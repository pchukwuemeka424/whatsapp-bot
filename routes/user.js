const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { deviceQueries, blocklistQueries, messageQueries } = require('../database');
const whatsappService = require('../whatsapp-service');
const router = express.Router();

// User dashboard
router.get('/dashboard', async (req, res) => {
    try {
        const userId = req.session.user.id;
        const devices = await deviceQueries.getUserDevices(userId);
        
        res.render('user/dashboard', {
            title: 'Dashboard',
            user: req.session.user,
            admin: null,
            devices
        });
    } catch (error) {
        console.error('Dashboard error:', error);
        res.render('error', {
            title: 'Error',
            message: 'Unable to load dashboard',
            error: {},
            user: req.session.user,
            admin: null
        });
    }
});

// Add new device
router.get('/devices/add', (req, res) => {
    res.render('user/add-device', {
        title: 'Add New Device',
        user: req.session.user,
        admin: null,
        error: null
    });
});

router.post('/devices/add', async (req, res) => {
    try {
        const userId = req.session.user.id;
        const { device_name } = req.body;
        
        if (!device_name || device_name.trim().length < 3) {
            return res.render('user/add-device', {
                title: 'Add New Device',
                user: req.session.user,
                admin: null,
                error: 'Device name must be at least 3 characters long'
            });
        }
        
        // Check device limit (max 3 devices per user)
        const existingDevices = await deviceQueries.getUserDevices(userId);
        if (existingDevices.length >= 3) {
            return res.render('user/add-device', {
                title: 'Add New Device',
                user: req.session.user,
                admin: null,
                error: 'Maximum of 3 devices allowed per user'
            });
        }
        
        // Generate unique session ID
        const sessionId = `user_${userId}_${uuidv4()}`;
        
        // Create device in database
        await deviceQueries.createDevice({
            user_id: userId,
            device_name: device_name.trim(),
            session_id: sessionId
        });
        
        // Initialize WhatsApp client
        const result = await whatsappService.createClient(sessionId, device_name.trim(), userId);
        
        if (result.success) {
            res.redirect(`/user/devices/${sessionId}/qr`);
        } else {
            res.render('user/add-device', {
                title: 'Add New Device',
                user: req.session.user,
                admin: null,
                error: 'Failed to initialize WhatsApp client: ' + result.error
            });
        }
    } catch (error) {
        console.error('Add device error:', error);
        res.render('user/add-device', {
            title: 'Add New Device',
            user: req.session.user,
            admin: null,
            error: 'An error occurred while adding the device'
        });
    }
});

// QR Code page
router.get('/devices/:sessionId/qr', async (req, res) => {
    try {
        const { sessionId } = req.params;
        const userId = req.session.user.id;
        
        // Verify device belongs to user
        const device = await deviceQueries.findBySessionId(sessionId);
        if (!device || device.user_id !== userId) {
            return res.status(404).render('error', {
                title: '404 - Device Not Found',
                message: 'Device not found or access denied',
                error: {},
                user: req.session.user,
                admin: null
            });
        }
        
        res.render('user/qr-code', {
            title: 'Scan QR Code',
            user: req.session.user,
            admin: null,
            device,
            sessionId
        });
    } catch (error) {
        console.error('QR code page error:', error);
        res.render('error', {
            title: 'Error',
            message: 'Unable to load QR code page',
            error: {},
            user: req.session.user,
            admin: null
        });
    }
});

// Device management
router.get('/devices/:deviceId/manage', async (req, res) => {
    try {
        const { deviceId } = req.params;
        const userId = req.session.user.id;
        
        // Get device details
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            return res.status(404).render('error', {
                title: '404 - Device Not Found',
                message: 'Device not found',
                error: {},
                user: req.session.user,
                admin: null
            });
        }
        
        // Get blocklist
        const blocklist = await blocklistQueries.getDeviceBlocklist(deviceId);
        
        // Get recent messages
        const recentMessages = await messageQueries.getDeviceMessages(deviceId, 50);
        
        res.render('user/manage-device', {
            title: `Manage ${device.device_name}`,
            user: req.session.user,
            admin: null,
            device,
            blocklist,
            recentMessages
        });
    } catch (error) {
        console.error('Device management error:', error);
        res.render('error', {
            title: 'Error',
            message: 'Unable to load device management page',
            error: {},
            user: req.session.user,
            admin: null
        });
    }
});

// Add to blocklist
router.post('/devices/:deviceId/blocklist/add', async (req, res) => {
    try {
        const { deviceId } = req.params;
        const { phone_number, contact_name, reason } = req.body;
        const userId = req.session.user.id;
        
        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            return res.status(404).json({ success: false, error: 'Device not found' });
        }
        
        if (!phone_number || phone_number.trim().length < 10) {
            return res.json({ success: false, error: 'Valid phone number is required' });
        }
        
        await blocklistQueries.addToBlocklist(
            deviceId,
            phone_number.trim(),
            contact_name ? contact_name.trim() : null,
            reason ? reason.trim() : null
        );
        
        res.json({ success: true });
    } catch (error) {
        console.error('Add to blocklist error:', error);
        res.json({ success: false, error: 'Failed to add to blocklist' });
    }
});

// Remove from blocklist
router.delete('/devices/:deviceId/blocklist/:blocklistId', async (req, res) => {
    try {
        const { deviceId, blocklistId } = req.params;
        const userId = req.session.user.id;
        
        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            return res.status(404).json({ success: false, error: 'Device not found' });
        }
        
        await blocklistQueries.removeFromBlocklist(blocklistId, deviceId);
        res.json({ success: true });
    } catch (error) {
        console.error('Remove from blocklist error:', error);
        res.json({ success: false, error: 'Failed to remove from blocklist' });
    }
});

// Send message
router.post('/devices/:deviceId/send-message', async (req, res) => {
    try {
        const { deviceId } = req.params;
        const { to, message } = req.body;
        const userId = req.session.user.id;
        
        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            return res.status(404).json({ success: false, error: 'Device not found' });
        }
        
        if (!to || !message) {
            return res.json({ success: false, error: 'Phone number and message are required' });
        }
        
        const result = await whatsappService.sendMessage(device.session_id, to, message);
        res.json(result);
    } catch (error) {
        console.error('Send message error:', error);
        res.json({ success: false, error: 'Failed to send message' });
    }
});

// Disconnect device
router.post('/devices/:deviceId/disconnect', async (req, res) => {
    try {
        const { deviceId } = req.params;
        const userId = req.session.user.id;
        
        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            return res.status(404).json({ success: false, error: 'Device not found' });
        }
        
        await whatsappService.disconnectClient(device.session_id);
        res.json({ success: true });
    } catch (error) {
        console.error('Disconnect device error:', error);
        res.json({ success: false, error: 'Failed to disconnect device' });
    }
});

// Delete device
router.delete('/devices/:deviceId', async (req, res) => {
    try {
        const { deviceId } = req.params;
        const userId = req.session.user.id;
        
        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            return res.status(404).json({ success: false, error: 'Device not found' });
        }
        
        // Disconnect and delete
        await whatsappService.disconnectClient(device.session_id);
        await deviceQueries.deleteDevice(deviceId, userId);
        
        res.json({ success: true });
    } catch (error) {
        console.error('Delete device error:', error);
        res.json({ success: false, error: 'Failed to delete device' });
    }
});

// User profile
router.get('/profile', (req, res) => {
    res.render('user/profile', {
        title: 'User Profile',
        user: req.session.user,
        admin: null
    });
});

module.exports = router;
