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
        const [results, fields] = await pool.execute(sql, params);
        // For SELECT queries, results is an array of rows
        // For INSERT/UPDATE/DELETE queries, results is an object with affectedRows, etc.
        console.log(`Query executed: ${sql.substring(0, 50)}...`);
        console.log(`Query result type: ${typeof results}, isArray: ${Array.isArray(results)}`);
        if (results && typeof results === 'object' && !Array.isArray(results)) {
            console.log(`Query result keys:`, Object.keys(results));
        }
        return results;
    } catch (error) {
        console.error('Database query error:', error);
        console.error('SQL:', sql);
        console.error('Params:', params);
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

    // Get device by ID
    async findById(id) {
        const sql = `
            SELECT wd.*, u.username, u.full_name, u.email, u.is_active
            FROM whatsapp_devices wd 
            JOIN users u ON wd.user_id = u.id
            WHERE wd.id = ?
        `;
        const results = await query(sql, [id]);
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
    },

    // Remove all blocklist entries for a device
    async removeAllForDevice(device_id) {
        const sql = 'DELETE FROM blocklists WHERE device_id = ?';
        return await query(sql, [device_id]);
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
        
        // Total blocked words
        const blockedWordsCount = await query('SELECT COUNT(*) as count FROM blocked_words');
        stats.totalBlockedWords = blockedWordsCount[0].count;
        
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
    },

    // Delete all messages for a device
    async deleteDeviceMessages(device_id) {
        const sql = 'DELETE FROM message_logs WHERE device_id = ?';
        return await query(sql, [device_id]);
    }
};

// Blocked words management functions
const blockedWordsQueries = {
    // Add blocked word
    async addBlockedWord(device_id, word, is_exact_match = false, is_case_sensitive = false, action = 'block', replacement_text = null) {
        const sql = 'INSERT INTO blocked_words (device_id, word, is_exact_match, is_case_sensitive, action, replacement_text) VALUES (?, ?, ?, ?, ?, ?)';
        return await query(sql, [device_id, word, is_exact_match, is_case_sensitive, action, replacement_text]);
    },

    // Get device blocked words
    async getDeviceBlockedWords(device_id) {
        const sql = 'SELECT * FROM blocked_words WHERE device_id = ? ORDER BY created_at DESC';
        return await query(sql, [device_id]);
    },

    // Get all blocked words (admin function)
    async getAllBlockedWords() {
        const sql = `
            SELECT bw.*, wd.device_name, u.username, u.full_name 
            FROM blocked_words bw
            JOIN whatsapp_devices wd ON bw.device_id = wd.id
            JOIN users u ON wd.user_id = u.id
            ORDER BY bw.created_at DESC
        `;
        return await query(sql);
    },

    // Update blocked word
    async updateBlockedWord(id, updates) {
        const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
        const values = Object.values(updates);
        const sql = `UPDATE blocked_words SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
        return await query(sql, [...values, id]);
    },

    // Delete blocked word
    async deleteBlockedWord(id, device_id = null) {
        const sql = device_id 
            ? 'DELETE FROM blocked_words WHERE id = ? AND device_id = ?'
            : 'DELETE FROM blocked_words WHERE id = ?';
        const params = device_id ? [id, device_id] : [id];
        return await query(sql, params);
    },

    // Check if message contains blocked words
    async checkBlockedWords(device_id, message) {
        const blockedWords = await this.getDeviceBlockedWords(device_id);
        const violations = [];

        for (const blockedWord of blockedWords) {
            const { word, is_exact_match, is_case_sensitive } = blockedWord;
            let messageToCheck = is_case_sensitive ? message : message.toLowerCase();
            let wordToCheck = is_case_sensitive ? word : word.toLowerCase();

            let found = false;
            if (is_exact_match) {
                // Exact word matching with word boundaries
                const regex = new RegExp(`\\b${escapeRegex(wordToCheck)}\\b`, is_case_sensitive ? 'g' : 'gi');
                found = regex.test(messageToCheck);
            } else {
                // Contains matching
                found = messageToCheck.includes(wordToCheck);
            }

            if (found) {
                violations.push(blockedWord);
            }
        }

        return violations;
    },

    // Remove all blocked words for a device
    async removeAllForDevice(device_id) {
        const sql = 'DELETE FROM blocked_words WHERE device_id = ?';
        return await query(sql, [device_id]);
    },

    // Get blocked words statistics
    async getBlockedWordsStats() {
        const stats = {};
        
        // Total blocked words
        const totalCount = await query('SELECT COUNT(*) as count FROM blocked_words');
        stats.totalBlockedWords = totalCount[0].count;
        
        // Blocked words by action
        const actionStats = await query(`
            SELECT action, COUNT(*) as count 
            FROM blocked_words 
            GROUP BY action
        `);
        stats.byAction = actionStats.reduce((acc, item) => {
            acc[item.action] = item.count;
            return acc;
        }, {});
        
        // Most active devices (by blocked words count)
        const deviceStats = await query(`
            SELECT wd.device_name, u.username, COUNT(bw.id) as blocked_words_count
            FROM blocked_words bw
            JOIN whatsapp_devices wd ON bw.device_id = wd.id
            JOIN users u ON wd.user_id = u.id
            GROUP BY bw.device_id
            ORDER BY blocked_words_count DESC
            LIMIT 10
        `);
        stats.topDevices = deviceStats;
        
        return stats;
    }
};

// Warning notifications management functions
const warningQueries = {
    // Log a blocked word warning
    async logWarning(device_id, phone_number, blocked_word_id, violation_word, action_taken, original_message, processed_message = null, warning_sent = false) {
        const sql = `
            INSERT INTO blocked_word_warnings 
            (device_id, phone_number, blocked_word_id, violation_word, action_taken, original_message, processed_message, warning_sent) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;
        return await query(sql, [device_id, phone_number, blocked_word_id, violation_word, action_taken, original_message, processed_message, warning_sent]);
    },

    // Get warnings for a device
    async getDeviceWarnings(device_id, limit = 100) {
        const sql = `
            SELECT bww.*, bw.word as blocked_word_text, bw.action as word_action
            FROM blocked_word_warnings bww
            JOIN blocked_words bw ON bww.blocked_word_id = bw.id
            WHERE bww.device_id = ?
            ORDER BY bww.created_at DESC
            LIMIT ?
        `;
        return await query(sql, [device_id, limit]);
    },

    // Get warnings for a specific phone number
    async getPhoneWarnings(device_id, phone_number, limit = 50) {
        const sql = `
            SELECT bww.*, bw.word as blocked_word_text, bw.action as word_action
            FROM blocked_word_warnings bww
            JOIN blocked_words bw ON bww.blocked_word_id = bw.id
            WHERE bww.device_id = ? AND bww.phone_number = ?
            ORDER BY bww.created_at DESC
            LIMIT ?
        `;
        return await query(sql, [device_id, phone_number, limit]);
    },

    // Get warning statistics for a device
    async getDeviceWarningStats(device_id, days = 30) {
        const sql = `
            SELECT 
                action_taken,
                COUNT(*) as count,
                DATE(created_at) as warning_date
            FROM blocked_word_warnings 
            WHERE device_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
            GROUP BY action_taken, DATE(created_at)
            ORDER BY warning_date DESC
        `;
        return await query(sql, [device_id, days]);
    },

    // Get frequent violators for a device
    async getFrequentViolators(device_id, limit = 10) {
        const sql = `
            SELECT 
                phone_number,
                COUNT(*) as violation_count,
                MAX(created_at) as last_violation,
                GROUP_CONCAT(DISTINCT violation_word) as common_violations
            FROM blocked_word_warnings 
            WHERE device_id = ?
            GROUP BY phone_number
            HAVING violation_count > 1
            ORDER BY violation_count DESC, last_violation DESC
            LIMIT ?
        `;
        return await query(sql, [device_id, limit]);
    },

    // Remove all warnings for a device
    async removeAllForDevice(device_id) {
        const sql = 'DELETE FROM blocked_word_warnings WHERE device_id = ?';
        return await query(sql, [device_id]);
    },

    // Get recent warnings across all devices (admin function)
    async getAllRecentWarnings(limit = 100) {
        const sql = `
            SELECT bww.*, bw.word as blocked_word_text, wd.device_name, u.username
            FROM blocked_word_warnings bww
            JOIN blocked_words bw ON bww.blocked_word_id = bw.id
            JOIN whatsapp_devices wd ON bww.device_id = wd.id
            JOIN users u ON wd.user_id = u.id
            ORDER BY bww.created_at DESC
            LIMIT ?
        `;
        return await query(sql, [limit]);
    },

    // Delete old warnings (cleanup function)
    async deleteOldWarnings(days = 90) {
        const sql = 'DELETE FROM blocked_word_warnings WHERE created_at < DATE_SUB(NOW(), INTERVAL ? DAY)';
        return await query(sql, [days]);
    },

    // Mark warning as sent
    async markWarningSent(warning_id) {
        const sql = 'UPDATE blocked_word_warnings SET warning_sent = TRUE WHERE id = ?';
        return await query(sql, [warning_id]);
    }
};

// Helper function to escape regex special characters
function escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
    pool,
    query,
    testConnection,
    userQueries,
    deviceQueries,
    blocklistQueries,
    adminQueries,
    messageQueries,
    blockedWordsQueries,
    warningQueries
};
