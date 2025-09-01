const express = require('express');
const { requireAdminAuth, requireAdminAuthAPI, redirectIfAdminAuthenticated } = require('../auth');
const { userQueries, deviceQueries, adminQueries, blockedWordsQueries } = require('../database');
const whatsappService = require('../whatsapp-service');
const router = express.Router();

// Admin login page (already handled in server.js, but kept for consistency)
router.get('/login', redirectIfAdminAuthenticated, (req, res) => {
    res.render('admin/login', {
        title: 'Admin Login',
        error: null,
        user: null,
        admin: null
    });
});

// Admin dashboard
router.get('/dashboard', requireAdminAuth, async (req, res) => {
    try {
        const stats = await adminQueries.getSystemStats();
        const recentDevices = await deviceQueries.getAllDevices();
        const activeClients = whatsappService.getActiveClients();
        
        res.render('admin/dashboard', {
            title: 'Admin Dashboard',
            user: null,
            admin: req.session.admin,
            stats,
            recentDevices: recentDevices.slice(0, 10), // Show only recent 10
            activeClients
        });
    } catch (error) {
        console.error('Admin dashboard error:', error);
        res.render('error', {
            title: 'Error',
            message: 'Unable to load admin dashboard',
            error: {},
            user: null,
            admin: req.session.admin
        });
    }
});

// Users management
router.get('/users', requireAdminAuth, async (req, res) => {
    try {
        const users = await userQueries.getAllUsers();
        
        res.render('admin/users', {
            title: 'Users Management',
            user: null,
            admin: req.session.admin,
            users
        });
    } catch (error) {
        console.error('Users management error:', error);
        res.render('error', {
            title: 'Error',
            message: 'Unable to load users',
            error: {},
            user: null,
            admin: req.session.admin
        });
    }
});

// User details
router.get('/users/:userId', requireAdminAuth, async (req, res) => {
    try {
        const { userId } = req.params;
        const user = await userQueries.findById(userId);
        
        if (!user) {
            return res.status(404).render('error', {
                title: '404 - User Not Found',
                message: 'User not found',
                error: {},
                user: null,
                admin: req.session.admin
            });
        }
        
        const devices = await deviceQueries.getUserDevices(userId);
        
        res.render('admin/user-details', {
            title: `User: ${user.full_name}`,
            user: null,
            admin: req.session.admin,
            selectedUser: user,
            devices
        });
    } catch (error) {
        console.error('User details error:', error);
        res.render('error', {
            title: 'Error',
            message: 'Unable to load user details',
            error: {},
            user: null,
            admin: req.session.admin
        });
    }
});

// Devices management
router.get('/devices', requireAdminAuth, async (req, res) => {
    try {
        const devices = await deviceQueries.getAllDevices();
        const activeClients = whatsappService.getActiveClients();
        
        // Merge active client status with device data
        const devicesWithStatus = devices.map(device => {
            const activeClient = activeClients.find(client => client.sessionId === device.session_id);
            return {
                ...device,
                realTimeStatus: activeClient ? activeClient.status : 'offline'
            };
        });
        
        res.render('admin/devices', {
            title: 'Devices Management',
            user: null,
            admin: req.session.admin,
            devices: devicesWithStatus
        });
    } catch (error) {
        console.error('Devices management error:', error);
        res.render('error', {
            title: 'Error',
            message: 'Unable to load devices',
            error: {},
            user: null,
            admin: req.session.admin
        });
    }
});

// Device details
router.get('/devices/:deviceId', requireAdminAuth, async (req, res) => {
    try {
        const { deviceId } = req.params;
        const device = await deviceQueries.findById(deviceId);
        
        if (!device) {
            return res.status(404).render('error', {
                title: '404 - Device Not Found',
                message: 'Device not found',
                error: {},
                user: null,
                admin: req.session.admin
            });
        }
        
        const activeClients = whatsappService.getActiveClients();
        const activeClient = activeClients.find(client => client.sessionId === device.session_id);
        device.realTimeStatus = activeClient ? activeClient.status : 'offline';
        
        res.render('admin/device-details', {
            title: `Device: ${device.device_name}`,
            user: null,
            admin: req.session.admin,
            device
        });
    } catch (error) {
        console.error('Device details error:', error);
        res.render('error', {
            title: 'Error',
            message: 'Unable to load device details',
            error: {},
            user: null,
            admin: req.session.admin
        });
    }
});

// System monitoring
router.get('/monitoring', requireAdminAuth, async (req, res) => {
    try {
        const activeClients = whatsappService.getActiveClients();
        const stats = await adminQueries.getSystemStats();
        
        res.render('admin/monitoring', {
            title: 'System Monitoring',
            user: null,
            admin: req.session.admin,
            activeClients,
            stats
        });
    } catch (error) {
        console.error('System monitoring error:', error);
        res.render('error', {
            title: 'Error',
            message: 'Unable to load monitoring page',
            error: {},
            user: null,
            admin: req.session.admin
        });
    }
});

// API endpoints for admin actions

// Restart device
router.post('/api/devices/:deviceId/restart', requireAdminAuthAPI, async (req, res) => {
    try {
        console.log('Restart device API called for device ID:', req.params.deviceId);
        const { deviceId } = req.params;
        const device = await deviceQueries.findById(deviceId);
        
        console.log('Device found:', device);
        if (!device) {
            console.log('Device not found for ID:', deviceId);
            return res.json({ success: false, error: 'Device not found' });
        }
        
        if (!device.session_id) {
            console.log('Device has no session_id:', device);
            return res.json({ success: false, error: 'Device has no session ID' });
        }
        
        console.log('Calling whatsappService.restartClient with session ID:', device.session_id);
        console.log('Device session_id type:', typeof device.session_id);
        console.log('Device session_id value:', device.session_id);
        
        const result = await whatsappService.restartClient(device.session_id);
        console.log('Restart result:', result);
        
        if (!result.success) {
            console.log('Restart failed with error:', result.error);
        }
        res.json(result);
    } catch (error) {
        console.error('Restart device error:', error);
        res.json({ success: false, error: 'Failed to restart device: ' + error.message });
    }
});

// Disconnect device
router.post('/api/devices/:deviceId/disconnect', requireAdminAuthAPI, async (req, res) => {
    try {
        console.log('Disconnect device API called for device ID:', req.params.deviceId);
        const { deviceId } = req.params;
        const device = await deviceQueries.findById(deviceId);
        
        console.log('Device found:', device);
        if (!device) {
            console.log('Device not found for ID:', deviceId);
            return res.json({ success: false, error: 'Device not found' });
        }
        
        console.log('Calling whatsappService.disconnectClient with session ID:', device.session_id);
        const result = await whatsappService.disconnectClient(device.session_id);
        console.log('Disconnect result:', result);
        res.json(result);
    } catch (error) {
        console.error('Disconnect device error:', error);
        res.json({ success: false, error: 'Failed to disconnect device: ' + error.message });
    }
});

// Delete device (admin action)
router.delete('/api/devices/:deviceId', requireAdminAuthAPI, async (req, res) => {
    try {
        const { deviceId } = req.params;
        const device = await deviceQueries.findById(deviceId);
        
        if (!device) {
            return res.json({ success: false, error: 'Device not found' });
        }
        
        // Disconnect and delete
        await whatsappService.disconnectClient(device.session_id);
        await deviceQueries.deleteDevice(deviceId);
        
        res.json({ success: true });
    } catch (error) {
        console.error('Delete device error:', error);
        res.json({ success: false, error: 'Failed to delete device' });
    }
});

// Toggle user status
router.post('/api/users/:userId/toggle-status', requireAdminAuthAPI, async (req, res) => {
    try {
        const { userId } = req.params;
        const user = await userQueries.findById(userId);
        
        if (!user) {
            return res.json({ success: false, error: 'User not found' });
        }
        
        const newStatus = !user.is_active;
        await userQueries.updateUser(userId, { is_active: newStatus });
        
        // If deactivating user, disconnect all their devices
        if (!newStatus) {
            const devices = await deviceQueries.getUserDevices(userId);
            for (const device of devices) {
                await whatsappService.disconnectClient(device.session_id);
            }
        }
        
        res.json({ success: true, newStatus });
    } catch (error) {
        console.error('Toggle user status error:', error);
        res.json({ success: false, error: 'Failed to toggle user status' });
    }
});

// Get system stats API
router.get('/api/stats', requireAdminAuthAPI, async (req, res) => {
    try {
        const stats = await adminQueries.getSystemStats();
        const activeClients = whatsappService.getActiveClients();
        
        res.json({
            ...stats,
            activeClients: activeClients.length
        });
    } catch (error) {
        console.error('Get stats error:', error);
        res.json({ error: 'Failed to get system stats' });
    }
});

// Clean up sessions
router.post('/api/cleanup-sessions', requireAdminAuthAPI, async (req, res) => {
    try {
        await whatsappService.cleanupSessions();
        res.json({ success: true, message: 'Session cleanup completed' });
    } catch (error) {
        console.error('Cleanup sessions error:', error);
        res.json({ success: false, error: 'Failed to cleanup sessions' });
    }
});

// Blocked Words Management Routes

// Blocked words management page
router.get('/blocked-words', requireAdminAuth, async (req, res) => {
    try {
        const blockedWords = await blockedWordsQueries.getAllBlockedWords();
        const stats = await blockedWordsQueries.getBlockedWordsStats();
        const devices = await deviceQueries.getAllDevices();
        
        res.render('admin/blocked-words', {
            title: 'Blocked Words Management',
            user: null,
            admin: req.session.admin,
            blockedWords,
            stats,
            devices
        });
    } catch (error) {
        console.error('Blocked words management error:', error);
        res.render('error', {
            title: 'Error',
            message: 'Unable to load blocked words management',
            error: {},
            user: null,
            admin: req.session.admin
        });
    }
});

// API: Get all blocked words
router.get('/api/blocked-words', requireAdminAuthAPI, async (req, res) => {
    try {
        const blockedWords = await blockedWordsQueries.getAllBlockedWords();
        res.json({ success: true, data: blockedWords });
    } catch (error) {
        console.error('Get blocked words error:', error);
        res.json({ success: false, error: 'Failed to fetch blocked words' });
    }
});

// API: Get blocked words for specific device
router.get('/api/devices/:deviceId/blocked-words', requireAdminAuthAPI, async (req, res) => {
    try {
        const { deviceId } = req.params;
        const blockedWords = await blockedWordsQueries.getDeviceBlockedWords(deviceId);
        res.json({ success: true, data: blockedWords });
    } catch (error) {
        console.error('Get device blocked words error:', error);
        res.json({ success: false, error: 'Failed to fetch device blocked words' });
    }
});

// API: Add blocked word
router.post('/api/blocked-words', requireAdminAuthAPI, async (req, res) => {
    try {
        const { device_id, word, is_exact_match, is_case_sensitive, action, replacement_text } = req.body;
        
        if (!device_id || !word) {
            return res.json({ success: false, error: 'Device ID and word are required' });
        }

        const result = await blockedWordsQueries.addBlockedWord(
            device_id, 
            word, 
            is_exact_match || false, 
            is_case_sensitive || false, 
            action || 'block', 
            replacement_text || null
        );
        
        res.json({ success: true, data: result });
    } catch (error) {
        console.error('Add blocked word error:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            res.json({ success: false, error: 'This word is already blocked for this device' });
        } else {
            res.json({ success: false, error: 'Failed to add blocked word' });
        }
    }
});

// API: Update blocked word
router.put('/api/blocked-words/:id', requireAdminAuthAPI, async (req, res) => {
    try {
        const { id } = req.params;
        const { word, is_exact_match, is_case_sensitive, action, replacement_text } = req.body;
        
        const updates = {};
        if (word !== undefined) updates.word = word;
        if (is_exact_match !== undefined) updates.is_exact_match = is_exact_match;
        if (is_case_sensitive !== undefined) updates.is_case_sensitive = is_case_sensitive;
        if (action !== undefined) updates.action = action;
        if (replacement_text !== undefined) updates.replacement_text = replacement_text;
        
        await blockedWordsQueries.updateBlockedWord(id, updates);
        res.json({ success: true });
    } catch (error) {
        console.error('Update blocked word error:', error);
        res.json({ success: false, error: 'Failed to update blocked word' });
    }
});

// API: Delete blocked word
router.delete('/api/blocked-words/:id', requireAdminAuthAPI, async (req, res) => {
    try {
        const { id } = req.params;
        await blockedWordsQueries.deleteBlockedWord(id);
        res.json({ success: true });
    } catch (error) {
        console.error('Delete blocked word error:', error);
        res.json({ success: false, error: 'Failed to delete blocked word' });
    }
});

// API: Bulk delete blocked words for device
router.delete('/api/devices/:deviceId/blocked-words', requireAdminAuthAPI, async (req, res) => {
    try {
        const { deviceId } = req.params;
        await blockedWordsQueries.removeAllForDevice(deviceId);
        res.json({ success: true, message: 'All blocked words removed for device' });
    } catch (error) {
        console.error('Bulk delete blocked words error:', error);
        res.json({ success: false, error: 'Failed to remove blocked words' });
    }
});

// API: Get blocked words statistics
router.get('/api/blocked-words/stats', requireAdminAuthAPI, async (req, res) => {
    try {
        const stats = await blockedWordsQueries.getBlockedWordsStats();
        res.json({ success: true, data: stats });
    } catch (error) {
        console.error('Get blocked words stats error:', error);
        res.json({ success: false, error: 'Failed to fetch statistics' });
    }
});

// API: Test message against blocked words
router.post('/api/devices/:deviceId/test-blocked-words', requireAdminAuthAPI, async (req, res) => {
    try {
        const { deviceId } = req.params;
        const { message } = req.body;
        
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
        console.error('Test blocked words error:', error);
        res.json({ success: false, error: 'Failed to test message' });
    }
});

// API: Restart device by session ID
router.post('/api/devices/restart-by-session/:sessionId', requireAdminAuthAPI, async (req, res) => {
    try {
        const { sessionId } = req.params;
        
        // Find device by session ID
        const devices = await deviceQueries.getAllDevices();
        const device = devices.find(d => d.session_id === sessionId);
        
        if (!device) {
            return res.json({ success: false, error: 'Device not found for this session' });
        }
        
        const result = await whatsappService.restartClient(sessionId);
        res.json(result);
    } catch (error) {
        console.error('Restart device by session error:', error);
        res.json({ success: false, error: 'Failed to restart device' });
    }
});

// API: Disconnect device by session ID
router.post('/api/devices/disconnect-by-session/:sessionId', requireAdminAuthAPI, async (req, res) => {
    try {
        const { sessionId } = req.params;
        
        // Find device by session ID
        const devices = await deviceQueries.getAllDevices();
        const device = devices.find(d => d.session_id === sessionId);
        
        if (!device) {
            return res.json({ success: false, error: 'Device not found for this session' });
        }
        
        const result = await whatsappService.disconnectClient(sessionId);
        res.json(result);
    } catch (error) {
        console.error('Disconnect device by session error:', error);
        res.json({ success: false, error: 'Failed to disconnect device' });
    }
});

module.exports = router;
