const express = require('express');
const { registerUser, loginUser, loginAdmin, validateRegistrationData } = require('../auth');
const router = express.Router();

// User registration
router.post('/register', async (req, res) => {
    try {
        const { username, email, password, confirm_password, full_name } = req.body;
        
        // Validate input data
        const validationErrors = validateRegistrationData(req.body);
        if (validationErrors.length > 0) {
            return res.render('auth/register', {
                title: 'User Registration',
                error: validationErrors[0],
                user: null,
                admin: null
            });
        }
        
        // Register user
        const result = await registerUser({ username, email, password, full_name });
        
        if (result.success) {
            res.render('auth/login', {
                title: 'User Login',
                success: 'Registration successful! Please log in.',
                error: null,
                user: null,
                admin: null
            });
        } else {
            res.render('auth/register', {
                title: 'User Registration',
                error: result.error,
                user: null,
                admin: null
            });
        }
    } catch (error) {
        console.error('Registration error:', error);
        res.render('auth/register', {
            title: 'User Registration',
            error: 'An error occurred during registration. Please try again.',
            user: null,
            admin: null
        });
    }
});

// User login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.render('auth/login', {
                title: 'User Login',
                error: 'Please provide both email and password',
                user: null,
                admin: null
            });
        }
        
        const result = await loginUser(email, password);
        
        if (result.success) {
            req.session.user = result.user;
            res.redirect('/user/dashboard');
        } else {
            res.render('auth/login', {
                title: 'User Login',
                error: result.error,
                user: null,
                admin: null
            });
        }
    } catch (error) {
        console.error('Login error:', error);
        res.render('auth/login', {
            title: 'User Login',
            error: 'An error occurred during login. Please try again.',
            user: null,
            admin: null
        });
    }
});

// Admin login
router.post('/admin/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.render('admin/login', {
                title: 'Admin Login',
                error: 'Please provide both username and password',
                user: null,
                admin: null
            });
        }
        
        const result = await loginAdmin(username, password);
        
        if (result.success) {
            req.session.admin = result.admin;
            res.redirect('/admin/dashboard');
        } else {
            res.render('admin/login', {
                title: 'Admin Login',
                error: result.error,
                user: null,
                admin: null
            });
        }
    } catch (error) {
        console.error('Admin login error:', error);
        res.render('admin/login', {
            title: 'Admin Login',
            error: 'An error occurred during login. Please try again.',
            user: null,
            admin: null
        });
    }
});

// User logout
router.post('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('Logout error:', err);
        }
        res.redirect('/');
    });
});

// Admin logout
router.post('/admin/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('Admin logout error:', err);
        }
        res.redirect('/admin/login');
    });
});

module.exports = router;
