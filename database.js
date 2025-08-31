const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

class Database {
    constructor(dbPath = './database.sqlite') {
        this.dbPath = dbPath;
        this.db = null;
    }

    async connect() {
        return new Promise((resolve, reject) => {
            this.db = new sqlite3.Database(this.dbPath, (err) => {
                if (err) {
                    console.error('Error opening database:', err);
                    reject(err);
                } else {
                    console.log('Connected to SQLite database');
                    resolve();
                }
            });
        });
    }

    async initialize() {
        try {
            await this.connect();
            await this.createTables();
            await this.createDefaultAdmin();
            console.log('Database initialized successfully');
        } catch (error) {
            console.error('Database initialization failed:', error);
            throw error;
        }
    }

    async createTables() {
        const schemaPath = path.join(__dirname, 'schema.sql');
        const schema = fs.readFileSync(schemaPath, 'utf8');
        
        return new Promise((resolve, reject) => {
            this.db.exec(schema, (err) => {
                if (err) {
                    console.error('Error creating tables:', err);
                    reject(err);
                } else {
                    console.log('Database tables created successfully');
                    resolve();
                }
            });
        });
    }

    async createDefaultAdmin() {
        const adminEmail = process.env.ADMIN_EMAIL || 'admin@example.com';
        const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
        
        try {
            // Check if admin already exists
            const existingAdmin = await this.getUserByEmail(adminEmail);
            if (existingAdmin) {
                console.log('Admin user already exists');
                return;
            }

            // Create admin user
            const hashedPassword = await bcrypt.hash(adminPassword, 12);
            await this.createUser({
                username: 'admin',
                email: adminEmail,
                password: hashedPassword,
                isAdmin: true
            });
            
            console.log(`Default admin created with email: ${adminEmail}`);
            console.log(`Default admin password: ${adminPassword}`);
            console.log('Please change the admin password after first login!');
        } catch (error) {
            console.error('Error creating default admin:', error);
        }
    }

    // User management methods
    async createUser({ username, email, password, isAdmin = false }) {
        return new Promise((resolve, reject) => {
            const stmt = this.db.prepare(`
                INSERT INTO users (username, email, password_hash, is_admin, created_at, updated_at)
                VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            `);
            
            stmt.run([username, email, password, isAdmin ? 1 : 0], function(err) {
                if (err) {
                    reject(err);
                } else {
                    resolve({ id: this.lastID, username, email, isAdmin });
                }
            });
        });
    }

    async getUserByEmail(email) {
        return new Promise((resolve, reject) => {
            this.db.get(
                'SELECT * FROM users WHERE email = ? AND is_active = 1',
                [email],
                (err, row) => {
                    if (err) reject(err);
                    else resolve(row);
                }
            );
        });
    }

    async getUserByUsername(username) {
        return new Promise((resolve, reject) => {
            this.db.get(
                'SELECT * FROM users WHERE username = ? AND is_active = 1',
                [username],
                (err, row) => {
                    if (err) reject(err);
                    else resolve(row);
                }
            );
        });
    }

    async getUserById(id) {
        return new Promise((resolve, reject) => {
            this.db.get(
                'SELECT * FROM users WHERE id = ? AND is_active = 1',
                [id],
                (err, row) => {
                    if (err) reject(err);
                    else resolve(row);
                }
            );
        });
    }

    async getAllUsers() {
        return new Promise((resolve, reject) => {
            this.db.all(
                'SELECT id, username, email, is_admin, is_active, created_at FROM users ORDER BY created_at DESC',
                [],
                (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                }
            );
        });
    }

    async updateUser(id, updates) {
        const fields = [];
        const values = [];
        
        Object.keys(updates).forEach(key => {
            if (key !== 'id') {
                fields.push(`${key} = ?`);
                values.push(updates[key]);
            }
        });
        
        if (fields.length === 0) return false;
        
        values.push(id);
        
        return new Promise((resolve, reject) => {
            const stmt = this.db.prepare(`
                UPDATE users 
                SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP 
                WHERE id = ?
            `);
            
            stmt.run(values, function(err) {
                if (err) reject(err);
                else resolve(this.changes > 0);
            });
        });
    }

    // WhatsApp device management
    async createWhatsAppDevice({ userId, deviceName, sessionId }) {
        return new Promise((resolve, reject) => {
            const stmt = this.db.prepare(`
                INSERT INTO whatsapp_devices (user_id, device_name, session_id, created_at)
                VALUES (?, ?, ?, CURRENT_TIMESTAMP)
            `);
            
            stmt.run([userId, deviceName, sessionId], function(err) {
                if (err) reject(err);
                else resolve({ id: this.lastID, userId, deviceName, sessionId });
            });
        });
    }

    async getDeviceBySessionId(sessionId) {
        return new Promise((resolve, reject) => {
            this.db.get(
                'SELECT * FROM whatsapp_devices WHERE session_id = ?',
                [sessionId],
                (err, row) => {
                    if (err) reject(err);
                    else resolve(row);
                }
            );
        });
    }

    async getUserDevices(userId) {
        return new Promise((resolve, reject) => {
            this.db.all(
                'SELECT * FROM whatsapp_devices WHERE user_id = ? ORDER BY created_at DESC',
                [userId],
                (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                }
            );
        });
    }

    async updateDeviceStatus(sessionId, updates) {
        const fields = [];
        const values = [];
        
        Object.keys(updates).forEach(key => {
            fields.push(`${key} = ?`);
            values.push(updates[key]);
        });
        
        values.push(sessionId);
        
        return new Promise((resolve, reject) => {
            const stmt = this.db.prepare(`
                UPDATE whatsapp_devices 
                SET ${fields.join(', ')}, last_seen = CURRENT_TIMESTAMP 
                WHERE session_id = ?
            `);
            
            stmt.run(values, function(err) {
                if (err) reject(err);
                else resolve(this.changes > 0);
            });
        });
    }

    // Blocked words management
    async addBlockedWord(userId, word) {
        return new Promise((resolve, reject) => {
            const stmt = this.db.prepare(`
                INSERT INTO blocked_words (user_id, word, created_at)
                VALUES (?, ?, CURRENT_TIMESTAMP)
            `);
            
            stmt.run([userId, word.toLowerCase()], function(err) {
                if (err) reject(err);
                else resolve({ id: this.lastID, userId, word });
            });
        });
    }

    async getUserBlockedWords(userId) {
        return new Promise((resolve, reject) => {
            this.db.all(
                'SELECT * FROM blocked_words WHERE user_id = ? AND is_active = 1',
                [userId],
                (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                }
            );
        });
    }

    async removeBlockedWord(userId, wordId) {
        return new Promise((resolve, reject) => {
            const stmt = this.db.prepare(`
                UPDATE blocked_words 
                SET is_active = 0 
                WHERE id = ? AND user_id = ?
            `);
            
            stmt.run([wordId, userId], function(err) {
                if (err) reject(err);
                else resolve(this.changes > 0);
            });
        });
    }

    // Message logging
    async logMessage({ deviceId, messageId, fromNumber, toNumber, messageBody, messageType, blocked = false, blockedWords = null }) {
        return new Promise((resolve, reject) => {
            const stmt = this.db.prepare(`
                INSERT INTO message_logs (device_id, message_id, from_number, to_number, message_body, message_type, blocked, blocked_words, timestamp)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            `);
            
            stmt.run([deviceId, messageId, fromNumber, toNumber, messageBody, messageType, blocked ? 1 : 0, blockedWords], function(err) {
                if (err) reject(err);
                else resolve({ id: this.lastID });
            });
        });
    }

    async getMessageLogs(deviceId, limit = 100) {
        return new Promise((resolve, reject) => {
            this.db.all(
                'SELECT * FROM message_logs WHERE device_id = ? ORDER BY timestamp DESC LIMIT ?',
                [deviceId, limit],
                (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                }
            );
        });
    }

    // Session management
    async createSession(userId, tokenHash, expiresAt) {
        return new Promise((resolve, reject) => {
            const stmt = this.db.prepare(`
                INSERT INTO user_sessions (user_id, token_hash, expires_at, created_at)
                VALUES (?, ?, ?, CURRENT_TIMESTAMP)
            `);
            
            stmt.run([userId, tokenHash, expiresAt], function(err) {
                if (err) reject(err);
                else resolve({ id: this.lastID });
            });
        });
    }

    async getValidSession(tokenHash) {
        return new Promise((resolve, reject) => {
            this.db.get(
                'SELECT * FROM user_sessions WHERE token_hash = ? AND expires_at > CURRENT_TIMESTAMP',
                [tokenHash],
                (err, row) => {
                    if (err) reject(err);
                    else resolve(row);
                }
            );
        });
    }

    async deleteSession(tokenHash) {
        return new Promise((resolve, reject) => {
            this.db.run(
                'DELETE FROM user_sessions WHERE token_hash = ?',
                [tokenHash],
                function(err) {
                    if (err) reject(err);
                    else resolve(this.changes > 0);
                }
            );
        });
    }

    async deleteUser(userId) {
        return new Promise((resolve, reject) => {
            // First delete related data
            this.db.serialize(() => {
                this.db.run('DELETE FROM user_sessions WHERE user_id = ?', [userId]);
                this.db.run('DELETE FROM whatsapp_devices WHERE user_id = ?', [userId]);
                this.db.run('DELETE FROM blocked_words WHERE user_id = ?', [userId]);
                this.db.run('DELETE FROM message_logs WHERE device_id IN (SELECT id FROM whatsapp_devices WHERE user_id = ?)', [userId]);
                
                // Finally delete the user
                this.db.run('DELETE FROM users WHERE id = ?', [userId], function(err) {
                    if (err) {
                        reject(err);
                    } else {
                        resolve(this.changes > 0);
                    }
                });
            });
        });
    }

    async updateUser(userId, updates) {
        const fields = [];
        const values = [];
        
        for (const [key, value] of Object.entries(updates)) {
            if (key !== 'id') {
                fields.push(`${key} = ?`);
                values.push(value);
            }
        }
        
        if (fields.length === 0) {
            return false;
        }
        
        values.push(userId);
        
        return new Promise((resolve, reject) => {
            this.db.run(
                `UPDATE users SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
                values,
                function(err) {
                    if (err) {
                        reject(err);
                    } else {
                        resolve(this.changes > 0);
                    }
                }
            );
        });
    }

    async getMessageStats() {
        return new Promise((resolve, reject) => {
            this.db.get(
                `SELECT 
                    COUNT(*) as total,
                    COUNT(CASE WHEN date(created_at) = date('now') THEN 1 END) as today,
                    COUNT(CASE WHEN date(created_at) >= date('now', '-30 days') THEN 1 END) as this_month
                FROM message_logs`,
                (err, row) => {
                    if (err) {
                        reject(err);
                    } else {
                        resolve(row || { total: 0, today: 0, this_month: 0 });
                    }
                }
            );
        });
    }

    async cleanup() {
        // Clean up expired sessions
        await new Promise((resolve, reject) => {
            this.db.run(
                'DELETE FROM user_sessions WHERE expires_at < CURRENT_TIMESTAMP',
                (err) => {
                    if (err) reject(err);
                    else resolve();
                }
            );
        });
    }

    close() {
        if (this.db) {
            this.db.close((err) => {
                if (err) {
                    console.error('Error closing database:', err);
                } else {
                    console.log('Database connection closed');
                }
            });
        }
    }
}

module.exports = Database;
