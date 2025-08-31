const express = require('express');
const { requireAdminAuth, redirectIfAdminAuthenticated } = require('../auth');
const { userQueries, deviceQueries, adminQueries } = require('../database');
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
        const devices = await deviceQueries.getAllDevices();
        const device = devices.find(d => d.id == deviceId);
        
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
router.post('/api/devices/:deviceId/restart', requireAdminAuth, async (req, res) => {
    try {
        const { deviceId } = req.params;
        const device = await deviceQueries.findById(deviceId);
        
        if (!device) {
            return res.json({ success: false, error: 'Device not found' });
        }
        
        const result = await whatsappService.restartClient(device.session_id);
        res.json(result);
    } catch (error) {
        console.error('Restart device error:', error);
        res.json({ success: false, error: 'Failed to restart device' });
    }
});

// Disconnect device
router.post('/api/devices/:deviceId/disconnect', requireAdminAuth, async (req, res) => {
    try {
        const { deviceId } = req.params;
        const device = await deviceQueries.findById(deviceId);
        
        if (!device) {
            return res.json({ success: false, error: 'Device not found' });
        }
        
        const result = await whatsappService.disconnectClient(device.session_id);
        res.json(result);
    } catch (error) {
        console.error('Disconnect device error:', error);
        res.json({ success: false, error: 'Failed to disconnect device' });
    }
});

// Delete device (admin action)
router.delete('/api/devices/:deviceId', requireAdminAuth, async (req, res) => {
    try {
        const { deviceId } = req.params;
        const devices = await deviceQueries.getAllDevices();
        const device = devices.find(d => d.id == deviceId);
        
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
router.post('/api/users/:userId/toggle-status', requireAdminAuth, async (req, res) => {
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
router.get('/api/stats', requireAdminAuth, async (req, res) => {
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
router.post('/api/cleanup-sessions', requireAdminAuth, async (req, res) => {
    try {
        await whatsappService.cleanupSessions();
        res.json({ success: true, message: 'Session cleanup completed' });
    } catch (error) {
        console.error('Cleanup sessions error:', error);
        res.json({ success: false, error: 'Failed to cleanup sessions' });
    }
});

module.exports = router;
