const bcrypt = require('bcryptjs');
const { userQueries, adminQueries } = require('./database');

// Hash password
async function hashPassword(password) {
    const saltRounds = 10;
    return await bcrypt.hash(password, saltRounds);
}

// Verify password
async function verifyPassword(password, hash) {
    return await bcrypt.compare(password, hash);
}

// Middleware to check if user is authenticated
function requireAuth(req, res, next) {
    if (req.session && req.session.user) {
        next();
    } else {
        res.redirect('/login');
    }
}

// Middleware to check if admin is authenticated
function requireAdminAuth(req, res, next) {
    if (req.session && req.session.admin) {
        next();
    } else {
        res.redirect('/admin/login');
    }
}

// Middleware to check if admin is authenticated for API routes
function requireAdminAuthAPI(req, res, next) {
    if (req.session && req.session.admin) {
        next();
    } else {
        res.status(401).json({ success: false, error: 'Authentication required' });
    }
}

// Middleware to redirect authenticated users away from login pages
function redirectIfAuthenticated(req, res, next) {
    if (req.session && req.session.user) {
        res.redirect('/dashboard');
    } else {
        next();
    }
}

// Middleware to redirect authenticated admins away from login pages
function redirectIfAdminAuthenticated(req, res, next) {
    if (req.session && req.session.admin) {
        res.redirect('/admin/dashboard');
    } else {
        next();
    }
}

// User registration
async function registerUser(userData) {
    const { username, email, password, full_name } = userData;
    
    try {
        // Check if user already exists
        const existingUser = await userQueries.findByEmail(email);
        if (existingUser) {
            throw new Error('User with this email already exists');
        }
        
        const existingUsername = await userQueries.findByUsername(username);
        if (existingUsername) {
            throw new Error('Username already taken');
        }
        
        // Hash password
        const password_hash = await hashPassword(password);
        
        // Create user
        const result = await userQueries.createUser({
            username,
            email,
            password_hash,
            full_name
        });
        
        return { success: true, userId: result.insertId };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

// User login
async function loginUser(email, password) {
    try {
        const user = await userQueries.findByEmail(email);
        if (!user) {
            throw new Error('Invalid email or password');
        }
        
        const isValidPassword = await verifyPassword(password, user.password_hash);
        if (!isValidPassword) {
            throw new Error('Invalid email or password');
        }
        
        // Remove password hash from user object
        delete user.password_hash;
        
        return { success: true, user };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

// Admin login
async function loginAdmin(username, password) {
    try {
        const admin = await adminQueries.findByUsername(username);
        if (!admin) {
            throw new Error('Invalid username or password');
        }
        
        const isValidPassword = await verifyPassword(password, admin.password_hash);
        if (!isValidPassword) {
            throw new Error('Invalid username or password');
        }
        
        // Update last login
        await adminQueries.updateLastLogin(admin.id);
        
        // Remove password hash from admin object
        delete admin.password_hash;
        
        return { success: true, admin };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

// Validate registration data
function validateRegistrationData(data) {
    const errors = [];
    
    if (!data.username || data.username.length < 3) {
        errors.push('Username must be at least 3 characters long');
    }
    
    if (!data.email || !isValidEmail(data.email)) {
        errors.push('Please provide a valid email address');
    }
    
    if (!data.password || data.password.length < 6) {
        errors.push('Password must be at least 6 characters long');
    }
    
    if (!data.full_name || data.full_name.length < 2) {
        errors.push('Full name must be at least 2 characters long');
    }
    
    if (data.password !== data.confirm_password) {
        errors.push('Passwords do not match');
    }
    
    return errors;
}

// Email validation
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

// Generate secure session ID
function generateSessionId() {
    return require('crypto').randomBytes(32).toString('hex');
}

// Session cleanup middleware
function cleanupExpiredSessions(req, res, next) {
    if (req.session && req.session.user) {
        // Check if session is expired (optional - Express session handles this automatically)
        req.session.touch(); // Update session activity
    }
    next();
}

module.exports = {
    hashPassword,
    verifyPassword,
    requireAuth,
    requireAdminAuth,
    requireAdminAuthAPI,
    redirectIfAuthenticated,
    redirectIfAdminAuthenticated,
    registerUser,
    loginUser,
    loginAdmin,
    validateRegistrationData,
    isValidEmail,
    generateSessionId,
    cleanupExpiredSessions
};
