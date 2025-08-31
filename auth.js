const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

class AuthService {
    constructor(database) {
        this.db = database;
        this.jwtSecret = process.env.JWT_SECRET || 'your-super-secret-jwt-key';
        this.sessionDuration = process.env.SESSION_DURATION || '24h';
    }

    // Generate JWT token
    generateToken(payload) {
        return jwt.sign(payload, this.jwtSecret, { 
            expiresIn: this.sessionDuration,
            issuer: 'whatsapp-bot',
            audience: 'whatsapp-bot-users'
        });
    }

    // Verify JWT token
    verifyToken(token) {
        try {
            return jwt.verify(token, this.jwtSecret, {
                issuer: 'whatsapp-bot',
                audience: 'whatsapp-bot-users'
            });
        } catch (error) {
            return null;
        }
    }

    // Hash password
    async hashPassword(password) {
        return bcrypt.hash(password, 12);
    }

    // Compare password
    async comparePassword(password, hash) {
        return bcrypt.compare(password, hash);
    }

    // Generate token hash for database storage
    generateTokenHash(token) {
        return crypto.createHash('sha256').update(token).digest('hex');
    }

    // Register user
    async register({ username, email, password }) {
        try {
            // Check if user already exists
            const existingUser = await this.db.getUserByEmail(email);
            if (existingUser) {
                throw new Error('User already exists with this email');
            }

            const existingUsername = await this.db.getUserByUsername(username);
            if (existingUsername) {
                throw new Error('Username already taken');
            }

            // Validate input
            if (!username || username.length < 3) {
                throw new Error('Username must be at least 3 characters long');
            }

            if (!email || !this.isValidEmail(email)) {
                throw new Error('Please provide a valid email address');
            }

            if (!password || password.length < 6) {
                throw new Error('Password must be at least 6 characters long');
            }

            // Hash password and create user
            const hashedPassword = await this.hashPassword(password);
            const user = await this.db.createUser({
                username,
                email,
                password: hashedPassword,
                isAdmin: false
            });

            return {
                success: true,
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    isAdmin: user.isAdmin
                }
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Login user
    async login({ email, password }) {
        try {
            // Find user
            const user = await this.db.getUserByEmail(email);
            if (!user) {
                throw new Error('Invalid email or password');
            }

            // Check password
            const isValidPassword = await this.comparePassword(password, user.password_hash);
            if (!isValidPassword) {
                throw new Error('Invalid email or password');
            }

            // Generate token
            const tokenPayload = {
                userId: user.id,
                username: user.username,
                email: user.email,
                isAdmin: user.is_admin === 1,
                type: 'access'
            };

            const token = this.generateToken(tokenPayload);
            const tokenHash = this.generateTokenHash(token);

            // Calculate expiration date
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + 1); // 24 hours from now

            // Store session in database
            await this.db.createSession(user.id, tokenHash, expiresAt.toISOString());

            return {
                success: true,
                token,
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    isAdmin: user.is_admin === 1
                }
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Logout user
    async logout(token) {
        try {
            const tokenHash = this.generateTokenHash(token);
            await this.db.deleteSession(tokenHash);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Validate session
    async validateSession(token) {
        try {
            // Verify JWT
            const decoded = this.verifyToken(token);
            if (!decoded) {
                return { valid: false, error: 'Invalid token' };
            }

            // Check database session
            const tokenHash = this.generateTokenHash(token);
            const session = await this.db.getValidSession(tokenHash);
            if (!session) {
                return { valid: false, error: 'Session expired or invalid' };
            }

            // Get current user data
            const user = await this.db.getUserById(decoded.userId);
            if (!user) {
                return { valid: false, error: 'User not found' };
            }

            return {
                valid: true,
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    isAdmin: user.is_admin === 1
                }
            };
        } catch (error) {
            return { valid: false, error: error.message };
        }
    }

    // Middleware for protecting routes
    requireAuth() {
        return async (req, res, next) => {
            try {
                const authHeader = req.headers.authorization;
                if (!authHeader || !authHeader.startsWith('Bearer ')) {
                    return res.status(401).json({ error: 'No token provided' });
                }

                const token = authHeader.substring(7);
                const validation = await this.validateSession(token);

                if (!validation.valid) {
                    return res.status(401).json({ error: validation.error });
                }

                req.user = validation.user;
                next();
            } catch (error) {
                res.status(500).json({ error: 'Authentication error' });
            }
        };
    }

    // Middleware for admin-only routes
    requireAdmin() {
        return async (req, res, next) => {
            try {
                if (!req.user) {
                    return res.status(401).json({ error: 'Authentication required' });
                }

                if (!req.user.isAdmin) {
                    return res.status(403).json({ error: 'Admin access required' });
                }

                next();
            } catch (error) {
                res.status(500).json({ error: 'Authorization error' });
            }
        };
    }

    // Utility functions
    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    // Change password
    async changePassword(userId, currentPassword, newPassword) {
        try {
            const user = await this.db.getUserById(userId);
            if (!user) {
                throw new Error('User not found');
            }

            const isValidPassword = await this.comparePassword(currentPassword, user.password_hash);
            if (!isValidPassword) {
                throw new Error('Current password is incorrect');
            }

            if (newPassword.length < 6) {
                throw new Error('New password must be at least 6 characters long');
            }

            const hashedNewPassword = await this.hashPassword(newPassword);
            await this.db.updateUser(userId, { password_hash: hashedNewPassword });

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Reset password (admin only)
    async resetUserPassword(adminUserId, targetUserId, newPassword) {
        try {
            const admin = await this.db.getUserById(adminUserId);
            if (!admin || !admin.is_admin) {
                throw new Error('Admin access required');
            }

            if (newPassword.length < 6) {
                throw new Error('Password must be at least 6 characters long');
            }

            const hashedPassword = await this.hashPassword(newPassword);
            await this.db.updateUser(targetUserId, { password_hash: hashedPassword });

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Create user (admin only)
    async createUser(username, email, password, role = 'user') {
        try {
            // Check if user already exists
            const existingUser = await this.db.getUserByEmail(email);
            if (existingUser) {
                throw new Error('User already exists with this email');
            }

            const existingUsername = await this.db.getUserByUsername(username);
            if (existingUsername) {
                throw new Error('Username already taken');
            }

            // Validate input
            if (!username || username.length < 3) {
                throw new Error('Username must be at least 3 characters long');
            }

            if (!email || !this.isValidEmail(email)) {
                throw new Error('Please provide a valid email address');
            }

            if (!password || password.length < 6) {
                throw new Error('Password must be at least 6 characters long');
            }

            // Hash password and create user
            const hashedPassword = await this.hashPassword(password);
            const user = await this.db.createUser({
                username,
                email,
                password: hashedPassword,
                isAdmin: role === 'admin'
            });

            return {
                success: true,
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    isAdmin: user.isAdmin
                }
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }
}

module.exports = AuthService;
