const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { deviceQueries, blocklistQueries, messageQueries, blockedWordsQueries, warningQueries } = require('../database');
const whatsappService = require('../whatsapp-service');
const router = express.Router();

// Middleware to log all requests for debugging
router.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
    next();
});

// User dashboard
router.get('/dashboard', async (req, res) => {
    try {
        const userId = req.session.user.id;
        const devices = await deviceQueries.getUserDevices(userId);
        
        // Log device information for debugging
        console.log(`User ${userId} has ${devices.length} devices:`, devices.map(d => ({id: d.id, name: d.device_name, status: d.status})));
        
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
        
        // Disconnect the WhatsApp client
        const disconnectResult = await whatsappService.disconnectClient(device.session_id);
        
        if (disconnectResult.success) {
            // Update device status in database
            await deviceQueries.updateDevice(deviceId, { 
                status: 'disconnected',
                last_seen: new Date()
            });
            
            res.json({ 
                success: true, 
                message: 'Device disconnected successfully' 
            });
        } else {
            res.json({ 
                success: false, 
                error: disconnectResult.error || 'Failed to disconnect device' 
            });
        }
    } catch (error) {
        console.error('Disconnect device error:', error);
        res.json({ success: false, error: 'Failed to disconnect device: ' + error.message });
    }
});

// Reconnect device (restart client)
router.post('/devices/:deviceId/reconnect', async (req, res) => {
    try {
        const { deviceId } = req.params;
        const userId = req.session.user.id;
        
        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            return res.status(404).json({ success: false, error: 'Device not found' });
        }
        
        if (device.status === 'connected') {
            return res.json({ success: false, error: 'Device is already connected' });
        }
        
        console.log(`Reconnecting device ${deviceId} (${device.device_name}) for user ${userId}`);
        
        // Reset device status to pending
        await deviceQueries.updateDevice(deviceId, { 
            status: 'pending', 
            qr_code: null,
            phone_number: null,
            last_seen: new Date()
        });
        
        // Restart the WhatsApp client
        const result = await whatsappService.restartClient(device.session_id);
        
        if (result.success) {
            console.log(`Successfully initiated reconnection for device ${deviceId}`);
            res.json({ 
                success: true, 
                message: 'Device reconnection initiated. Please scan the QR code.',
                sessionId: device.session_id,
                redirectUrl: `/user/devices/${device.session_id}/qr`
            });
        } else {
            console.error(`Failed to restart client for device ${deviceId}:`, result.error);
            res.json({ 
                success: false, 
                error: result.error || 'Failed to restart client' 
            });
        }
    } catch (error) {
        console.error('Reconnect device error:', error);
        res.json({ 
            success: false, 
            error: 'Failed to reconnect device: ' + error.message 
        });
    }
});

// Refresh all device statuses (must be before parameterized routes)
router.post('/devices/refresh-status', async (req, res) => {
    console.log('Refresh device status endpoint called');
    try {
        const userId = req.session.user.id;
        console.log('User ID:', userId);
        const devices = await deviceQueries.getUserDevices(userId);
        console.log('Found devices:', devices.length);
        
        const updatedDevices = [];
        
        for (const device of devices) {
            const clientStatus = whatsappService.getClientStatus(device.session_id);
            
            // Update database if status differs
            if (clientStatus !== device.status && clientStatus !== 'not_found') {
                await deviceQueries.updateDevice(device.id, { 
                    status: clientStatus,
                    last_seen: new Date()
                });
            }
            
            updatedDevices.push({
                id: device.id,
                device_name: device.device_name,
                status: clientStatus !== 'not_found' ? clientStatus : device.status,
                phone_number: device.phone_number,
                last_seen: device.last_seen
            });
        }
        
        res.json({ 
            success: true, 
            data: updatedDevices 
        });
    } catch (error) {
        console.error('Refresh device status error:', error);
        res.json({ success: false, error: 'Failed to refresh device status' });
    }
});

// Get device status
router.get('/devices/:deviceId/status', async (req, res) => {
    try {
        const { deviceId } = req.params;
        const userId = req.session.user.id;
        
        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            return res.status(404).json({ success: false, error: 'Device not found' });
        }
        
        // Get real-time status from WhatsApp service
        const clientStatus = whatsappService.getClientStatus(device.session_id);
        
        // Update database status if it differs from client status
        if (clientStatus !== device.status && clientStatus !== 'not_found') {
            await deviceQueries.updateDevice(deviceId, { 
                status: clientStatus,
                last_seen: new Date()
            });
            device.status = clientStatus;
        }
        
        res.json({ 
            success: true, 
            data: {
                id: device.id,
                device_name: device.device_name,
                status: device.status,
                phone_number: device.phone_number,
                last_seen: device.last_seen,
                client_status: clientStatus
            }
        });
    } catch (error) {
        console.error('Get device status error:', error);
        res.json({ success: false, error: 'Failed to get device status' });
    }
});

// Delete device
router.delete('/devices/:deviceId', async (req, res) => {
    console.log('=== DELETE DEVICE ENDPOINT CALLED ===');
    console.log('Request method:', req.method);
    console.log('Request URL:', req.originalUrl);
    console.log('Request params:', req.params);
    console.log('Session user:', req.session ? req.session.user : 'No session');

    try {
        const { deviceId } = req.params;

        if (!req.session || !req.session.user) {
            console.log('ERROR: No user session found');
            return res.status(401).json({ success: false, error: 'Authentication required' });
        }

        const userId = req.session.user.id;
        console.log(`Delete request - Device ID: ${deviceId}, User ID: ${userId}`);

        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        console.log(`User has ${devices.length} devices:`, devices.map(d => ({id: d.id, name: d.device_name})));

        const device = devices.find(d => d.id == deviceId);

        if (!device) {
            console.log(`Device ${deviceId} not found for user ${userId}`);
            return res.status(404).json({ success: false, error: 'Device not found' });
        }
        
        console.log(`Deleting device ${deviceId} (${device.device_name}) for user ${userId}`);

        // Disconnect the WhatsApp client first
        const disconnectResult = await whatsappService.disconnectClient(device.session_id);
        if (!disconnectResult.success) {
            console.warn(`Failed to disconnect client for device ${deviceId}:`, disconnectResult.error);
        }

        // Clean up related data in the correct order
        try {
            // Convert deviceId to integer to ensure proper database queries
            const deviceIdInt = parseInt(deviceId);
            console.log(`Using device ID as integer: ${deviceIdInt}`);

            // Remove all warnings for this device first (before blocked words due to foreign key)
            console.log(`Removing warnings for device ${deviceIdInt}...`);
            await warningQueries.removeAllForDevice(deviceIdInt);
            console.log(`Cleaned up warnings for device ${deviceIdInt}`);

            // Remove all blocked words for this device
            console.log(`Removing blocked words for device ${deviceIdInt}...`);
            await blockedWordsQueries.removeAllForDevice(deviceIdInt);
            console.log(`Cleaned up blocked words for device ${deviceIdInt}`);

            // Remove all blocklist entries for this device
            console.log(`Removing blocklist for device ${deviceIdInt}...`);
            await blocklistQueries.removeAllForDevice(deviceIdInt);
            console.log(`Cleaned up blocklist for device ${deviceIdInt}`);

            // Remove all message logs for this device
            console.log(`Removing message logs for device ${deviceIdInt}...`);
            await messageQueries.deleteDeviceMessages(deviceIdInt);
            console.log(`Cleaned up messages for device ${deviceIdInt}`);

        } catch (cleanupError) {
            console.error(`Error during cleanup for device ${deviceId}:`, cleanupError);
            console.error('Cleanup error details:', cleanupError.message);
            console.error('Stack trace:', cleanupError.stack);
            // Continue with device deletion even if cleanup fails
        }

                // Delete the device
        console.log(`Deleting device record for device ${deviceId}...`);
        const deleteResult = await deviceQueries.deleteDevice(deviceId, userId);
        console.log(`Delete result:`, deleteResult);
        console.log(`Delete result type:`, typeof deleteResult);
        console.log(`Delete result keys:`, deleteResult ? Object.keys(deleteResult) : 'null');

        // Handle different result formats from MySQL2
        let affectedRows = 0;
        if (deleteResult) {
            if (typeof deleteResult.affectedRows !== 'undefined') {
                affectedRows = deleteResult.affectedRows;
            } else if (Array.isArray(deleteResult) && deleteResult.length > 0) {
                affectedRows = deleteResult[0].affectedRows || 0;
            }
        }

        console.log(`Affected rows: ${affectedRows}`);

        if (affectedRows > 0) {
            console.log(`Successfully deleted device ${deviceId}`);
            res.json({
                success: true,
                message: 'Device and all associated data deleted successfully'
            });
        } else {
            console.log(`No rows affected when deleting device ${deviceId}`);
            res.json({
                success: false,
                error: 'Device not found or already deleted'
            });
        }
        
    } catch (error) {
        console.error('Delete device error:', error);
        res.json({ 
            success: false, 
            error: 'Failed to delete device: ' + error.message 
        });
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

// Blocked Words Management for Users

// Get blocked words for user's device
router.get('/devices/:deviceId/blocked-words', async (req, res) => {
    try {
        const { deviceId } = req.params;
        const userId = req.session.user.id;
        
        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            console.log(`Device ${deviceId} not found for user ${userId}. Available devices:`, devices.map(d => ({id: d.id, name: d.device_name})));
            return res.status(404).json({ 
                success: false, 
                error: 'Device not found or does not belong to your account',
                available_devices: devices.map(d => ({id: d.id, name: d.device_name}))
            });
        }
        
        const blockedWords = await blockedWordsQueries.getDeviceBlockedWords(deviceId);
        res.json({ success: true, data: blockedWords });
    } catch (error) {
        console.error('Get user blocked words error:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch blocked words' });
    }
});

// Add blocked word for user's device
router.post('/devices/:deviceId/blocked-words', async (req, res) => {
    try {
        const { deviceId } = req.params;
        const userId = req.session.user.id;
        const { word, is_exact_match, is_case_sensitive, action, replacement_text } = req.body;
        
        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            return res.status(404).json({ success: false, error: 'Device not found' });
        }
        
        if (!word) {
            return res.json({ success: false, error: 'Word is required' });
        }
        
        const result = await blockedWordsQueries.addBlockedWord(
            deviceId, 
            word, 
            is_exact_match || false, 
            is_case_sensitive || false, 
            action || 'block', 
            replacement_text || null
        );
        
        res.json({ success: true, data: result });
    } catch (error) {
        console.error('Add user blocked word error:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            res.json({ success: false, error: 'This word is already blocked for this device' });
        } else {
            res.json({ success: false, error: 'Failed to add blocked word' });
        }
    }
});

// Update blocked word for user's device
router.put('/devices/:deviceId/blocked-words/:wordId', async (req, res) => {
    try {
        const { deviceId, wordId } = req.params;
        const userId = req.session.user.id;
        const { word, is_exact_match, is_case_sensitive, action, replacement_text } = req.body;
        
        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            return res.status(404).json({ success: false, error: 'Device not found' });
        }
        
        // Verify blocked word belongs to the device
        const blockedWords = await blockedWordsQueries.getDeviceBlockedWords(deviceId);
        const blockedWord = blockedWords.find(w => w.id == wordId);
        
        if (!blockedWord) {
            return res.status(404).json({ success: false, error: 'Blocked word not found' });
        }
        
        const updates = {};
        if (word !== undefined) updates.word = word;
        if (is_exact_match !== undefined) updates.is_exact_match = is_exact_match;
        if (is_case_sensitive !== undefined) updates.is_case_sensitive = is_case_sensitive;
        if (action !== undefined) updates.action = action;
        if (replacement_text !== undefined) updates.replacement_text = replacement_text;
        
        await blockedWordsQueries.updateBlockedWord(wordId, updates);
        res.json({ success: true });
    } catch (error) {
        console.error('Update user blocked word error:', error);
        res.json({ success: false, error: 'Failed to update blocked word' });
    }
});

// Delete blocked word for user's device
router.delete('/devices/:deviceId/blocked-words/:wordId', async (req, res) => {
    try {
        const { deviceId, wordId } = req.params;
        const userId = req.session.user.id;
        
        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            return res.status(404).json({ success: false, error: 'Device not found' });
        }
        
        // Verify blocked word belongs to the device
        const blockedWords = await blockedWordsQueries.getDeviceBlockedWords(deviceId);
        const blockedWord = blockedWords.find(w => w.id == wordId);
        
        if (!blockedWord) {
            return res.status(404).json({ success: false, error: 'Blocked word not found' });
        }
        
        await blockedWordsQueries.deleteBlockedWord(wordId, deviceId);
        res.json({ success: true });
    } catch (error) {
        console.error('Delete user blocked word error:', error);
        res.json({ success: false, error: 'Failed to delete blocked word' });
    }
});

// Test message against blocked words for user's device
router.post('/devices/:deviceId/test-blocked-words', async (req, res) => {
    try {
        const { deviceId } = req.params;
        const userId = req.session.user.id;
        const { message } = req.body;
        
        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            return res.status(404).json({ success: false, error: 'Device not found' });
        }
        
        if (!message) {
            return res.json({ success: false, error: 'Message is required' });
        }
        
        const violations = await blockedWordsQueries.checkBlockedWords(deviceId, message);
        res.json({ 
            success: true, 
            data: {
                message,
                violations,
                isBlocked: violations.length > 0
            }
        });
    } catch (error) {
        console.error('Test user blocked words error:', error);
        res.json({ success: false, error: 'Failed to test message' });
    }
});

// ===== WARNING MANAGEMENT ENDPOINTS =====

// Get warnings for a device
router.get('/devices/:deviceId/warnings', async (req, res) => {
    try {
        const { deviceId } = req.params;
        const { limit = 50 } = req.query;
        const userId = req.session.user.id;
        
        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            return res.status(404).json({ 
                success: false, 
                error: 'Device not found or does not belong to your account' 
            });
        }
        
        const warnings = await warningQueries.getDeviceWarnings(deviceId, parseInt(limit));
        res.json({ success: true, data: warnings });
    } catch (error) {
        console.error('Get device warnings error:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch warnings' });
    }
});

// Get warning statistics for a device
router.get('/devices/:deviceId/warning-stats', async (req, res) => {
    try {
        const { deviceId } = req.params;
        const { days = 30 } = req.query;
        const userId = req.session.user.id;
        
        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            return res.status(404).json({ 
                success: false, 
                error: 'Device not found or does not belong to your account' 
            });
        }
        
        const stats = await warningQueries.getDeviceWarningStats(deviceId, parseInt(days));
        const violators = await warningQueries.getFrequentViolators(deviceId, 10);
        
        res.json({ 
            success: true, 
            data: { 
                stats: stats,
                frequent_violators: violators
            }
        });
    } catch (error) {
        console.error('Get device warning stats error:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch warning statistics' });
    }
});

// Get warnings for a specific phone number on a device
router.get('/devices/:deviceId/warnings/phone/:phoneNumber', async (req, res) => {
    try {
        const { deviceId, phoneNumber } = req.params;
        const { limit = 20 } = req.query;
        const userId = req.session.user.id;
        
        // Verify device belongs to user
        const devices = await deviceQueries.getUserDevices(userId);
        const device = devices.find(d => d.id == deviceId);
        
        if (!device) {
            return res.status(404).json({ 
                success: false, 
                error: 'Device not found or does not belong to your account' 
            });
        }
        
        const warnings = await warningQueries.getPhoneWarnings(deviceId, phoneNumber, parseInt(limit));
        res.json({ success: true, data: warnings });
    } catch (error) {
        console.error('Get phone warnings error:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch phone warnings' });
    }
});

module.exports = router;
