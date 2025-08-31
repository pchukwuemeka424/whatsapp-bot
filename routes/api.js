const express = require('express');
const rateLimit = require('express-rate-limit');
const whatsappService = require('../whatsapp-service');
const { deviceQueries } = require('../database');
const router = express.Router();

// API rate limiting
const apiLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 30, // Limit each IP to 30 requests per windowMs
    message: { error: 'Too many API requests, please try again later.' }
});

router.use(apiLimiter);

// Get QR code for a session (real-time updates)
router.get('/qr/:sessionId', async (req, res) => {
    try {
        const { sessionId } = req.params;
        
        // Verify session exists and user has access (if user is logged in)
        if (req.session && req.session.user) {
            const device = await deviceQueries.findBySessionId(sessionId);
            if (!device || device.user_id !== req.session.user.id) {
                return res.status(404).json({ error: 'Session not found or access denied' });
            }
        }
        
        const qrCode = whatsappService.getQRCode(sessionId);
        const status = whatsappService.getClientStatus(sessionId);
        
        res.json({
            qrCode: qrCode || null,
            status: status,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Get QR code error:', error);
        res.status(500).json({ error: 'Failed to get QR code' });
    }
});

// Get client status
router.get('/status/:sessionId', async (req, res) => {
    try {
        const { sessionId } = req.params;
        
        // Verify session exists and user has access (if user is logged in)
        if (req.session && req.session.user) {
            const device = await deviceQueries.findBySessionId(sessionId);
            if (!device || device.user_id !== req.session.user.id) {
                return res.status(404).json({ error: 'Session not found or access denied' });
            }
        }
        
        const status = whatsappService.getClientStatus(sessionId);
        
        res.json({
            status: status,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Get status error:', error);
        res.status(500).json({ error: 'Failed to get status' });
    }
});

// Webhook for WhatsApp events (if needed for external integrations)
router.post('/webhook/whatsapp/:sessionId', async (req, res) => {
    try {
        const { sessionId } = req.params;
        const { event, data } = req.body;
        
        // Verify session exists
        const device = await deviceQueries.findBySessionId(sessionId);
        if (!device) {
            return res.status(404).json({ error: 'Session not found' });
        }
        
        // Handle webhook events
        switch (event) {
            case 'status_change':
                await deviceQueries.updateDevice(device.id, { 
                    status: data.status,
                    last_seen: new Date()
                });
                break;
            
            case 'message_received':
                // Custom message handling logic can be added here
                console.log(`Webhook message received for ${sessionId}:`, data);
                break;
            
            default:
                console.log(`Unknown webhook event: ${event}`);
        }
        
        res.json({ success: true });
    } catch (error) {
        console.error('Webhook error:', error);
        res.status(500).json({ error: 'Webhook processing failed' });
    }
});

// Health check endpoint
router.get('/health', (req, res) => {
    const activeClients = whatsappService.getActiveClients();
    
    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        activeClients: activeClients.length,
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        version: require('../package.json').version
    });
});

// Get device statistics (for user dashboard)
router.get('/device-stats/:deviceId', async (req, res) => {
    try {
        const { deviceId } = req.params;
        
        // Verify user has access to this device
        if (req.session && req.session.user) {
            const devices = await deviceQueries.getUserDevices(req.session.user.id);
            const device = devices.find(d => d.id == deviceId);
            
            if (!device) {
                return res.status(404).json({ error: 'Device not found or access denied' });
            }
            
            // Get additional stats
            const stats = {
                deviceId: device.id,
                deviceName: device.device_name,
                status: device.status,
                phoneNumber: device.phone_number,
                lastSeen: device.last_seen,
                createdAt: device.created_at,
                blockedContacts: device.blocked_contacts || 0,
                realTimeStatus: whatsappService.getClientStatus(device.session_id)
            };
            
            res.json(stats);
        } else {
            res.status(401).json({ error: 'Authentication required' });
        }
    } catch (error) {
        console.error('Get device stats error:', error);
        res.status(500).json({ error: 'Failed to get device statistics' });
    }
});

// Refresh QR code (force regeneration)
router.post('/refresh-qr/:sessionId', async (req, res) => {
    try {
        const { sessionId } = req.params;
        
        // Verify session exists and user has access
        if (req.session && req.session.user) {
            const device = await deviceQueries.findBySessionId(sessionId);
            if (!device || device.user_id !== req.session.user.id) {
                return res.status(404).json({ error: 'Session not found or access denied' });
            }
        }
        
        // Restart the client to generate new QR code
        const result = await whatsappService.restartClient(sessionId);
        
        if (result.success) {
            res.json({ success: true, message: 'QR code refresh initiated' });
        } else {
            res.json({ success: false, error: result.error });
        }
    } catch (error) {
        console.error('Refresh QR error:', error);
        res.status(500).json({ error: 'Failed to refresh QR code' });
    }
});

module.exports = router;
