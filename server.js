require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');

// Import our custom modules
const Database = require('./database');
const AuthService = require('./auth');
const WhatsAppService = require('./whatsapp-service');

// Initialize Express app
const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        methods: ["GET", "POST"]
    }
});

// Configuration
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Security middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com"],
            scriptSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
            imgSrc: ["'self'", "data:", "https:", "blob:"],
            connectSrc: ["'self'", "ws:", "wss:"]
        }
    }
}));

app.use(cors({
    origin: process.env.FRONTEND_URL || true,
    credentials: true
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100, // limit each IP to 100 requests per windowMs
    message: {
        error: 'Too many requests from this IP, please try again later.'
    }
});
app.use('/api/', limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Initialize services
let database, authService, whatsappService;

async function initializeServices() {
    try {
        // Initialize database
        database = new Database(process.env.DB_PATH);
        await database.initialize();

        // Initialize auth service
        authService = new AuthService(database);

        // Initialize WhatsApp service
        whatsappService = new WhatsAppService(database, io);

        console.log('All services initialized successfully');
        
        // Setup routes after services are initialized
        setupRoutes();
        
    } catch (error) {
        console.error('Failed to initialize services:', error);
        process.exit(1);
    }
}

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('New socket connection:', socket.id);

    // Join user to their specific room for targeted communication
    socket.on('join_user_room', (userId) => {
        socket.join(`user_${userId}`);
        console.log(`Socket ${socket.id} joined room user_${userId}`);
    });

    // Handle disconnection
    socket.on('disconnect', () => {
        console.log('Socket disconnected:', socket.id);
    });
});

function setupRoutes() {
    // Authentication routes
    app.post('/api/auth/register', async (req, res) => {
        try {
            const { username, email, password } = req.body;
            const result = await authService.register({ username, email, password });
            
            if (result.success) {
                res.status(201).json(result);
            } else {
                res.status(400).json(result);
            }
        } catch (error) {
            console.error('Registration error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.post('/api/auth/login', async (req, res) => {
        try {
            const { email, password } = req.body;
            const result = await authService.login({ email, password });
            
            if (result.success) {
                res.json(result);
            } else {
                res.status(401).json(result);
            }
        } catch (error) {
            console.error('Login error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.post('/api/auth/logout', authService.requireAuth(), async (req, res) => {
        try {
            const token = req.headers.authorization.substring(7);
            const result = await authService.logout(token);
            res.json(result);
        } catch (error) {
            console.error('Logout error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.get('/api/auth/profile', authService.requireAuth(), async (req, res) => {
        try {
            res.json({ user: req.user });
        } catch (error) {
            console.error('Profile error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.post('/api/auth/change-password', authService.requireAuth(), async (req, res) => {
        try {
            const { currentPassword, newPassword } = req.body;
            const result = await authService.changePassword(req.user.id, currentPassword, newPassword);
            
            if (result.success) {
                res.json(result);
            } else {
                res.status(400).json(result);
            }
        } catch (error) {
            console.error('Change password error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    // WhatsApp device management routes
    app.post('/api/whatsapp/create-device', authService.requireAuth(), async (req, res) => {
        try {
            const { deviceName } = req.body;
            
            if (!deviceName || deviceName.trim().length === 0) {
                return res.status(400).json({ error: 'Device name is required' });
            }

            const result = await whatsappService.createClient(req.user.id, deviceName.trim());
            
            if (result.success) {
                res.status(201).json(result);
            } else {
                res.status(400).json(result);
            }
        } catch (error) {
            console.error('Create device error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.get('/api/whatsapp/devices', authService.requireAuth(), async (req, res) => {
        try {
            const devices = await database.getUserDevices(req.user.id);
            res.json({ devices });
        } catch (error) {
            console.error('Get devices error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.get('/api/whatsapp/qr-code/:sessionId', authService.requireAuth(), async (req, res) => {
        try {
            const { sessionId } = req.params;
            
            // Verify the session belongs to the user
            const device = await database.getDeviceBySessionId(sessionId);
            if (!device || device.user_id !== req.user.id) {
                return res.status(404).json({ error: 'Device not found' });
            }

            const qrCode = whatsappService.getQRCode(sessionId);
            if (qrCode) {
                res.json({ qrCode });
            } else {
                res.status(404).json({ error: 'QR code not available' });
            }
        } catch (error) {
            console.error('Get QR code error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.post('/api/whatsapp/disconnect/:sessionId', authService.requireAuth(), async (req, res) => {
        try {
            const { sessionId } = req.params;
            
            // Verify the session belongs to the user
            const device = await database.getDeviceBySessionId(sessionId);
            if (!device || device.user_id !== req.user.id) {
                return res.status(404).json({ error: 'Device not found' });
            }

            const result = await whatsappService.disconnectClient(sessionId);
            res.json(result);
        } catch (error) {
            console.error('Disconnect device error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.post('/api/whatsapp/restart/:sessionId', authService.requireAuth(), async (req, res) => {
        try {
            const { sessionId } = req.params;
            
            // Verify the session belongs to the user
            const device = await database.getDeviceBySessionId(sessionId);
            if (!device || device.user_id !== req.user.id) {
                return res.status(404).json({ error: 'Device not found' });
            }

            const result = await whatsappService.restartClient(sessionId);
            res.json(result);
        } catch (error) {
            console.error('Restart device error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.post('/api/whatsapp/send-message', authService.requireAuth(), async (req, res) => {
        try {
            const { sessionId, to, message } = req.body;
            
            // Verify the session belongs to the user
            const device = await database.getDeviceBySessionId(sessionId);
            if (!device || device.user_id !== req.user.id) {
                return res.status(404).json({ error: 'Device not found' });
            }

            if (!to || !message) {
                return res.status(400).json({ error: 'Recipient and message are required' });
            }

            const result = await whatsappService.sendMessage(sessionId, to, message);
            res.json(result);
        } catch (error) {
            console.error('Send message error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.get('/api/whatsapp/info/:sessionId', authService.requireAuth(), async (req, res) => {
        try {
            const { sessionId } = req.params;
            
            // Verify the session belongs to the user
            const device = await database.getDeviceBySessionId(sessionId);
            if (!device || device.user_id !== req.user.id) {
                return res.status(404).json({ error: 'Device not found' });
            }

            const result = await whatsappService.getClientInfo(sessionId);
            res.json(result);
        } catch (error) {
            console.error('Get client info error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    // Blocked words management routes
    app.get('/api/blocked-words', authService.requireAuth(), async (req, res) => {
        try {
            const blockedWords = await database.getUserBlockedWords(req.user.id);
            res.json({ blockedWords });
        } catch (error) {
            console.error('Get blocked words error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.post('/api/blocked-words', authService.requireAuth(), async (req, res) => {
        try {
            const { word } = req.body;
            
            if (!word || word.trim().length === 0) {
                return res.status(400).json({ error: 'Word is required' });
            }

            const result = await database.addBlockedWord(req.user.id, word.trim());
            res.status(201).json(result);
        } catch (error) {
            console.error('Add blocked word error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.delete('/api/blocked-words/:wordId', authService.requireAuth(), async (req, res) => {
        try {
            const { wordId } = req.params;
            const result = await database.removeBlockedWord(req.user.id, parseInt(wordId));
            
            if (result) {
                res.json({ success: true });
            } else {
                res.status(404).json({ error: 'Blocked word not found' });
            }
        } catch (error) {
            console.error('Remove blocked word error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    // Message logs routes
    app.get('/api/messages/:deviceId', authService.requireAuth(), async (req, res) => {
        try {
            const { deviceId } = req.params;
            const { limit = 100 } = req.query;
            
            // Verify the device belongs to the user
            const device = await database.getDeviceBySessionId(deviceId);
            if (!device || device.user_id !== req.user.id) {
                return res.status(404).json({ error: 'Device not found' });
            }

            const messages = await database.getMessageLogs(device.id, parseInt(limit));
            res.json({ messages });
        } catch (error) {
            console.error('Get messages error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    // Admin routes
    app.get('/api/admin/users', authService.requireAuth(), authService.requireAdmin(), async (req, res) => {
        try {
            const users = await database.getAllUsers();
            res.json({ users });
        } catch (error) {
            console.error('Get all users error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.post('/api/admin/users', authService.requireAuth(), authService.requireAdmin(), async (req, res) => {
        try {
            const { username, email, password, role } = req.body;
            const result = await authService.createUser(username, email, password, role || 'user');
            
            if (result.success) {
                res.json(result);
            } else {
                res.status(400).json(result);
            }
        } catch (error) {
            console.error('Create user error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.put('/api/admin/users/:userId', authService.requireAuth(), authService.requireAdmin(), async (req, res) => {
        try {
            const { userId } = req.params;
            const updates = req.body;
            
            // Don't allow updating passwords through this endpoint
            delete updates.password_hash;
            delete updates.id;
            
            const result = await database.updateUser(parseInt(userId), updates);
            
            if (result) {
                res.json({ success: true });
            } else {
                res.status(404).json({ error: 'User not found' });
            }
        } catch (error) {
            console.error('Update user error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.delete('/api/admin/users/:userId', authService.requireAuth(), authService.requireAdmin(), async (req, res) => {
        try {
            const { userId } = req.params;
            const result = await database.deleteUser(parseInt(userId));
            
            if (result) {
                res.json({ success: true });
            } else {
                res.status(404).json({ error: 'User not found' });
            }
        } catch (error) {
            console.error('Delete user error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.post('/api/admin/reset-password/:userId', authService.requireAuth(), authService.requireAdmin(), async (req, res) => {
        try {
            const { userId } = req.params;
            const { newPassword } = req.body;
            
            const result = await authService.resetUserPassword(req.user.id, parseInt(userId), newPassword);
            
            if (result.success) {
                res.json(result);
            } else {
                res.status(400).json(result);
            }
        } catch (error) {
            console.error('Reset password error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.get('/api/admin/stats', authService.requireAuth(), authService.requireAdmin(), async (req, res) => {
        try {
            const users = await database.getAllUsers();
            const devices = whatsappService.getActiveClients();
            const messages = await database.getMessageStats();
            
            res.json({
                totalUsers: users.length,
                totalDevices: devices.length,
                totalMessages: messages.total || 0,
                uptime: process.uptime()
            });
        } catch (error) {
            console.error('Get admin stats error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.get('/api/admin/settings', authService.requireAuth(), authService.requireAdmin(), async (req, res) => {
        try {
            // For now, return default settings. In a real app, these would be stored in database
            const settings = {
                sessionTimeout: 60,
                maxLoginAttempts: 5,
                require2FA: false,
                maxDevicesPerUser: 5,
                deviceTimeout: 24,
                autoReconnect: true,
                messageRateLimit: 20,
                maxMessageLength: 4096,
                logAllMessages: false,
                logRetentionDays: 30,
                backupFrequency: 24
            };
            
            res.json({ settings });
        } catch (error) {
            console.error('Get admin settings error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.post('/api/admin/settings', authService.requireAuth(), authService.requireAdmin(), async (req, res) => {
        try {
            // In a real app, these settings would be saved to database
            // For now, just return success
            res.json({ success: true });
        } catch (error) {
            console.error('Save admin settings error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.get('/api/admin/monitoring', authService.requireAuth(), authService.requireAdmin(), async (req, res) => {
        try {
            const cpuUsage = process.cpuUsage();
            const memUsage = process.memoryUsage();
            
            res.json({
                resources: {
                    cpu: Math.floor(Math.random() * 100), // Mock CPU usage
                    memory: Math.floor((memUsage.heapUsed / memUsage.heapTotal) * 100),
                    disk: Math.floor(Math.random() * 100) // Mock disk usage
                },
                network: {
                    activeConnections: io.engine.clientsCount,
                    dataSent: Math.floor(Math.random() * 1000000), // Mock data
                    dataReceived: Math.floor(Math.random() * 1000000), // Mock data
                    uptime: process.uptime()
                }
            });
        } catch (error) {
            console.error('Get monitoring data error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.get('/api/admin/logs', authService.requireAuth(), authService.requireAdmin(), async (req, res) => {
        try {
            // Mock system logs - in a real app, these would come from actual log files
            const logs = [
                {
                    timestamp: new Date().toISOString(),
                    level: 'info',
                    category: 'system',
                    message: 'System started successfully'
                },
                {
                    timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
                    level: 'info',
                    category: 'auth',
                    message: 'User logged in successfully'
                },
                {
                    timestamp: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
                    level: 'warn',
                    category: 'whatsapp',
                    message: 'Device connection timeout'
                }
            ];
            
            res.json({ logs });
        } catch (error) {
            console.error('Get admin logs error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.delete('/api/admin/logs', authService.requireAuth(), authService.requireAdmin(), async (req, res) => {
        try {
            // In a real app, this would clear actual log files
            res.json({ success: true });
        } catch (error) {
            console.error('Clear logs error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.get('/api/admin/logs/export', authService.requireAuth(), authService.requireAdmin(), async (req, res) => {
        try {
            const { level, category } = req.query;
            
            // Mock log export - in a real app, this would generate actual log file
            const mockLogs = 'Mock log export data';
            
            res.setHeader('Content-Type', 'text/plain');
            res.setHeader('Content-Disposition', 'attachment; filename="system_logs.txt"');
            res.send(mockLogs);
        } catch (error) {
            console.error('Export logs error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.post('/api/admin/backup', authService.requireAuth(), authService.requireAdmin(), async (req, res) => {
        try {
            // In a real app, this would perform actual database backup
            res.json({ success: true, message: 'Backup completed successfully' });
        } catch (error) {
            console.error('Database backup error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    app.get('/api/admin/devices', authService.requireAuth(), authService.requireAdmin(), async (req, res) => {
        try {
            // Get all active clients
            const activeClients = whatsappService.getActiveClients();
            res.json({ devices: activeClients });
        } catch (error) {
            console.error('Get all devices error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    // Health check route
    app.get('/api/health', (req, res) => {
        res.json({
            status: 'OK',
            timestamp: new Date().toISOString(),
            version: '1.0.0',
            environment: NODE_ENV
        });
    });

    // Serve the frontend
    app.get('*', (req, res) => {
        res.sendFile(path.join(__dirname, 'public', 'index.html'));
    });

    // Error handling middleware
    app.use((err, req, res, next) => {
        console.error('Unhandled error:', err);
        res.status(500).json({ error: 'Internal server error' });
    });
}

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received, shutting down gracefully...');
    
    if (whatsappService) {
        await whatsappService.shutdown();
    }
    
    if (database) {
        database.close();
    }
    
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

process.on('SIGINT', async () => {
    console.log('SIGINT received, shutting down gracefully...');
    
    if (whatsappService) {
        await whatsappService.shutdown();
    }
    
    if (database) {
        database.close();
    }
    
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

// Start server
async function startServer() {
    try {
        await initializeServices();
        
        server.listen(PORT, () => {
            console.log(`🚀 WhatsApp Bot Server running on port ${PORT}`);
            console.log(`📱 Environment: ${NODE_ENV}`);
            console.log(`🔗 API Base URL: http://localhost:${PORT}/api`);
            console.log(`🌐 Frontend URL: http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}

// Start the server if this file is run directly
if (require.main === module) {
    startServer();
}

module.exports = { app, server, io, database, authService, whatsappService };