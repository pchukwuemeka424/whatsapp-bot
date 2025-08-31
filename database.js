const mysql = require('mysql2/promise');
require('dotenv').config({ path: './config.env' });

// Database configuration
const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'whatsapp_bot_manager',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
};

// Create connection pool
const pool = mysql.createPool(dbConfig);

// Test database connection
async function testConnection() {
    try {
        const connection = await pool.getConnection();
        console.log('✅ Database connected successfully');
        connection.release();
        return true;
    } catch (error) {
        console.error('❌ Database connection failed:', error.message);
        return false;
    }
}

// Generic query function
async function query(sql, params = []) {
    try {
        const [results] = await pool.execute(sql, params);
        return results;
    } catch (error) {
        console.error('Database query error:', error);
        throw error;
    }
}

// User-related database functions
const userQueries = {
    // Create new user
    async createUser(userData) {
        const { username, email, password_hash, full_name } = userData;
        const sql = 'INSERT INTO users (username, email, password_hash, full_name) VALUES (?, ?, ?, ?)';
        return await query(sql, [username, email, password_hash, full_name]);
    },

    // Find user by email
    async findByEmail(email) {
        const sql = 'SELECT * FROM users WHERE email = ? AND is_active = TRUE';
        const results = await query(sql, [email]);
        return results[0] || null;
    },

    // Find user by username
    async findByUsername(username) {
        const sql = 'SELECT * FROM users WHERE username = ? AND is_active = TRUE';
        const results = await query(sql, [username]);
        return results[0] || null;
    },

    // Find user by ID
    async findById(id) {
        const sql = 'SELECT * FROM users WHERE id = ? AND is_active = TRUE';
        const results = await query(sql, [id]);
        return results[0] || null;
    },

    // Get all users (admin function)
    async getAllUsers() {
        const sql = `
            SELECT u.*, 
                   COUNT(wd.id) as device_count,
                   MAX(wd.last_seen) as last_activity
            FROM users u 
            LEFT JOIN whatsapp_devices wd ON u.id = wd.user_id 
            WHERE u.is_active = TRUE
            GROUP BY u.id 
            ORDER BY u.created_at DESC
        `;
        return await query(sql);
    },

    // Update user
    async updateUser(id, updates) {
        const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
        const values = Object.values(updates);
        const sql = `UPDATE users SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
        return await query(sql, [...values, id]);
    }
};

// Device-related database functions
const deviceQueries = {
    // Create new device
    async createDevice(deviceData) {
        const { user_id, device_name, session_id } = deviceData;
        const sql = 'INSERT INTO whatsapp_devices (user_id, device_name, session_id) VALUES (?, ?, ?)';
        return await query(sql, [user_id, device_name, session_id]);
    },

    // Get user's devices
    async getUserDevices(user_id) {
        const sql = `
            SELECT wd.*, 
                   COUNT(bl.id) as blocked_contacts
            FROM whatsapp_devices wd 
            LEFT JOIN blocklists bl ON wd.id = bl.device_id
            WHERE wd.user_id = ? 
            GROUP BY wd.id
            ORDER BY wd.created_at DESC
        `;
        return await query(sql, [user_id]);
    },

    // Get device by session ID
    async findBySessionId(session_id) {
        const sql = 'SELECT * FROM whatsapp_devices WHERE session_id = ?';
        const results = await query(sql, [session_id]);
        return results[0] || null;
    },

    // Update device status and info
    async updateDevice(id, updates) {
        const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
        const values = Object.values(updates);
        const sql = `UPDATE whatsapp_devices SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
        return await query(sql, [...values, id]);
    },

    // Get all devices (admin function)
    async getAllDevices() {
        const sql = `
            SELECT wd.*, u.username, u.full_name, u.email,
                   COUNT(bl.id) as blocked_contacts,
                   COUNT(ml.id) as message_count
            FROM whatsapp_devices wd 
            JOIN users u ON wd.user_id = u.id
            LEFT JOIN blocklists bl ON wd.id = bl.device_id
            LEFT JOIN message_logs ml ON wd.id = ml.device_id
            GROUP BY wd.id
            ORDER BY wd.last_seen DESC
        `;
        return await query(sql);
    },

    // Delete device
    async deleteDevice(id, user_id = null) {
        const sql = user_id 
            ? 'DELETE FROM whatsapp_devices WHERE id = ? AND user_id = ?'
            : 'DELETE FROM whatsapp_devices WHERE id = ?';
        const params = user_id ? [id, user_id] : [id];
        return await query(sql, params);
    }
};

// Blocklist-related database functions
const blocklistQueries = {
    // Add to blocklist
    async addToBlocklist(device_id, phone_number, contact_name = null, reason = null) {
        const sql = 'INSERT INTO blocklists (device_id, phone_number, contact_name, reason) VALUES (?, ?, ?, ?)';
        return await query(sql, [device_id, phone_number, contact_name, reason]);
    },

    // Get device blocklist
    async getDeviceBlocklist(device_id) {
        const sql = 'SELECT * FROM blocklists WHERE device_id = ? ORDER BY blocked_at DESC';
        return await query(sql, [device_id]);
    },

    // Remove from blocklist
    async removeFromBlocklist(id, device_id = null) {
        const sql = device_id 
            ? 'DELETE FROM blocklists WHERE id = ? AND device_id = ?'
            : 'DELETE FROM blocklists WHERE id = ?';
        const params = device_id ? [id, device_id] : [id];
        return await query(sql, params);
    },

    // Check if number is blocked
    async isBlocked(device_id, phone_number) {
        const sql = 'SELECT id FROM blocklists WHERE device_id = ? AND phone_number = ?';
        const results = await query(sql, [device_id, phone_number]);
        return results.length > 0;
    }
};

// Admin-related database functions
const adminQueries = {
    // Find admin by username
    async findByUsername(username) {
        const sql = 'SELECT * FROM admin_users WHERE username = ?';
        const results = await query(sql, [username]);
        return results[0] || null;
    },

    // Update admin last login
    async updateLastLogin(id) {
        const sql = 'UPDATE admin_users SET last_login = CURRENT_TIMESTAMP WHERE id = ?';
        return await query(sql, [id]);
    },

    // Get system stats
    async getSystemStats() {
        const stats = {};
        
        // Total users
        const userCount = await query('SELECT COUNT(*) as count FROM users WHERE is_active = TRUE');
        stats.totalUsers = userCount[0].count;
        
        // Total devices
        const deviceCount = await query('SELECT COUNT(*) as count FROM whatsapp_devices');
        stats.totalDevices = deviceCount[0].count;
        
        // Connected devices
        const connectedCount = await query('SELECT COUNT(*) as count FROM whatsapp_devices WHERE status = "connected"');
        stats.connectedDevices = connectedCount[0].count;
        
        // Total blocked contacts
        const blockedCount = await query('SELECT COUNT(*) as count FROM blocklists');
        stats.totalBlockedContacts = blockedCount[0].count;
        
        // Recent messages (last 24 hours)
        const messageCount = await query('SELECT COUNT(*) as count FROM message_logs WHERE timestamp >= DATE_SUB(NOW(), INTERVAL 24 HOUR)');
        stats.recentMessages = messageCount[0].count;
        
        return stats;
    }
};

// Message logging functions
const messageQueries = {
    // Log message
    async logMessage(device_id, from_number, to_number, message_type, message_content) {
        const sql = 'INSERT INTO message_logs (device_id, from_number, to_number, message_type, message_content) VALUES (?, ?, ?, ?, ?)';
        return await query(sql, [device_id, from_number, to_number, message_type, message_content]);
    },

    // Get device messages
    async getDeviceMessages(device_id, limit = 100) {
        const sql = 'SELECT * FROM message_logs WHERE device_id = ? ORDER BY timestamp DESC LIMIT ?';
        return await query(sql, [device_id, limit]);
    }
};

module.exports = {
    pool,
    query,
    testConnection,
    userQueries,
    deviceQueries,
    blocklistQueries,
    adminQueries,
    messageQueries
};
