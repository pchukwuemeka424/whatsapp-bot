const express = require('express');
const session = require('express-session');
const path = require('path');
const http = require('http');
const socketIo = require('socket.io');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
require('dotenv').config({ path: './config.env' });

// Import custom modules
const { testConnection } = require('./database');
const whatsappService = require('./whatsapp-service');
const {
    requireAuth,
    requireAdminAuth,
    redirectIfAuthenticated,
    redirectIfAdminAuthenticated,
    cleanupExpiredSessions
} = require('./auth');

// Import routes
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');
const adminRoutes = require('./routes/admin');
const apiRoutes = require('./routes/api');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// Security middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com"],
            scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com"],
            imgSrc: ["'self'", "data:", "https:"],
            fontSrc: ["'self'", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com"]
        }
    }
}));

app.use(cors());

// Rate limiting
const limiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: process.env.MAX_REQUESTS_PER_MINUTE || 100,
    message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session configuration
app.use(session({
    secret: process.env.SESSION_SECRET || 'your-secret-key-change-this',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        maxAge: parseInt(process.env.SESSION_TIMEOUT || '3600') * 1000 // Convert to milliseconds
    }
}));

// Session cleanup middleware
app.use(cleanupExpiredSessions);

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// Make Socket.IO available to routes
app.use((req, res, next) => {
    req.io = io;
    next();
});

// Routes
app.use('/auth', authRoutes);
app.use('/user', requireAuth, userRoutes);
app.use('/admin', adminRoutes);
app.use('/api', apiRoutes);

// Home route
app.get('/', (req, res) => {
    if (req.session.user) {
        res.redirect('/user/dashboard');
    } else if (req.session.admin) {
        res.redirect('/admin/dashboard');
    } else {
        res.render('index', { 
            title: 'WhatsApp Bot Manager',
            user: null,
            admin: null
        });
    }
});

// Login routes
app.get('/login', redirectIfAuthenticated, (req, res) => {
    res.render('auth/login', { 
        title: 'User Login',
        error: null,
        user: null,
        admin: null
    });
});

app.get('/register', redirectIfAuthenticated, (req, res) => {
    res.render('auth/register', { 
        title: 'User Registration',
        error: null,
        user: null,
        admin: null
    });
});

// Admin login route
app.get('/admin/login', redirectIfAdminAuthenticated, (req, res) => {
    res.render('admin/login', { 
        title: 'Admin Login',
        error: null,
        user: null,
        admin: null
    });
});

// Socket.IO for real-time QR code updates
io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    
    // Join session-specific room for QR code updates
    socket.on('join-session', (sessionId) => {
        socket.join(`session-${sessionId}`);
        
        // Send current QR code if available
        const qrCode = whatsappService.getQRCode(sessionId);
        if (qrCode) {
            socket.emit('qr-code', qrCode);
        }
        
        // Send current status
        const status = whatsappService.getClientStatus(sessionId);
        socket.emit('status-update', status);
    });
    
    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).render('error', {
        title: 'Error',
        message: 'Something went wrong!',
        error: process.env.NODE_ENV === 'development' ? err : {},
        user: req.session.user || null,
        admin: req.session.admin || null
    });
});

// Test QR code pages (for debugging)
app.get('/test-qr', (req, res) => {
    res.sendFile(path.join(__dirname, 'test-qr.html'));
});

app.get('/test-qr-simple', (req, res) => {
    res.sendFile(path.join(__dirname, 'test-qr-simple.html'));
});

// 404 handler
app.use((req, res) => {
    res.status(404).render('error', {
        title: '404 - Page Not Found',
        message: 'The page you are looking for does not exist.',
        error: {},
        user: req.session.user || null,
        admin: req.session.admin || null
    });
});

// Start server
const PORT = process.env.PORT || 3000;

async function startServer() {
    try {
        // Test database connection
        const dbConnected = await testConnection();
        if (!dbConnected) {
            console.error('Failed to connect to database. Please check your configuration.');
            process.exit(1);
        }
        
        // Initialize existing WhatsApp devices
        await whatsappService.initializeExistingDevices();
        
        // Start server
        server.listen(PORT, () => {
            console.log(`
╔══════════════════════════════════════════════════════════╗
║                 WhatsApp Bot Manager                     ║
║                     Server Started                       ║
╠══════════════════════════════════════════════════════════╣
║  Port: ${PORT.toString().padEnd(49)} ║
║  Environment: ${(process.env.NODE_ENV || 'development').padEnd(42)} ║
║  Database: Connected ✅                                  ║
║  WhatsApp Service: Initialized ✅                        ║
╚══════════════════════════════════════════════════════════╝

🌐 Access the application:
   👤 User Portal: http://localhost:${PORT}
   🔧 Admin Portal: http://localhost:${PORT}/admin

📱 Features:
   • Multi-user WhatsApp device linking
   • QR code authentication
   • Blocklist management
   • Real-time device monitoring
   • Admin dashboard

🔑 Default Admin Credentials:
   Username: admin
   Password: admin123
            `);
        });
        
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received. Shutting down gracefully...');
    
    // Cleanup WhatsApp sessions
    for (const sessionId of whatsappService.clients.keys()) {
        await whatsappService.disconnectClient(sessionId);
    }
    
    server.close(() => {
        console.log('Server closed.');
        process.exit(0);
    });
});

process.on('SIGINT', async () => {
    console.log('SIGINT received. Shutting down gracefully...');
    
    // Cleanup WhatsApp sessions
    for (const sessionId of whatsappService.clients.keys()) {
        await whatsappService.disconnectClient(sessionId);
    }
    
    server.close(() => {
        console.log('Server closed.');
        process.exit(0);
    });
});

startServer();
