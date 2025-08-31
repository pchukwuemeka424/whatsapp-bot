const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const QRCode = require('qrcode');
const path = require('path');
const fs = require('fs').promises;
const { deviceQueries, blocklistQueries, messageQueries } = require('./database');

class WhatsAppService {
    constructor() {
        this.clients = new Map(); // Store multiple client instances
        this.qrCodes = new Map(); // Store QR codes for pending connections
        this.sessionsPath = process.env.WHATSAPP_SESSION_PATH || './sessions/';
        this.initializeSessionsDirectory();
    }

    async initializeSessionsDirectory() {
        try {
            await fs.mkdir(this.sessionsPath, { recursive: true });
        } catch (error) {
            console.error('Error creating sessions directory:', error);
        }
    }

    // Create a new WhatsApp client for a user
    async createClient(sessionId, deviceName, userId) {
        try {
            // Check if WhatsApp client creation is possible
            if (!Client || !LocalAuth) {
                throw new Error('WhatsApp client dependencies not available');
            }
            
            const client = new Client({
                authStrategy: new LocalAuth({
                    clientId: sessionId,
                    dataPath: this.sessionsPath
                }),
                puppeteer: {
                    headless: true,
                    args: [
                        '--no-sandbox',
                        '--disable-setuid-sandbox',
                        '--disable-dev-shm-usage',
                        '--disable-accelerated-2d-canvas',
                        '--no-first-run',
                        '--no-zygote',
                        '--disable-gpu',
                        '--disable-web-security',
                        '--disable-features=VizDisplayCompositor'
                    ]
                }
            });

            // Store client reference
            this.clients.set(sessionId, {
                client,
                userId,
                deviceName,
                status: 'initializing'
            });

            // Set up event listeners
            this.setupClientEventListeners(client, sessionId, userId);

            // Initialize client
            await client.initialize();

            return { success: true, sessionId };
        } catch (error) {
            console.error(`Error creating client for session ${sessionId}:`, error);
            this.clients.delete(sessionId);
            return { success: false, error: error.message };
        }
    }

    setupClientEventListeners(client, sessionId, userId) {
        // QR Code generation
        client.on('qr', async (qr) => {
            try {
                const qrCodeData = await QRCode.toDataURL(qr);
                this.qrCodes.set(sessionId, qrCodeData);
                
                // Update database with QR code
                await deviceQueries.updateDevice(
                    await this.getDeviceIdBySessionId(sessionId),
                    { qr_code: qrCodeData, status: 'pending' }
                );

                console.log(`QR Code generated for session ${sessionId}`);
            } catch (error) {
                console.error('Error generating QR code:', error);
            }
        });

        // Client ready
        client.on('ready', async () => {
            try {
                const clientInfo = client.info;
                const deviceId = await this.getDeviceIdBySessionId(sessionId);
                
                await deviceQueries.updateDevice(deviceId, {
                    status: 'connected',
                    phone_number: clientInfo.wid.user,
                    qr_code: null, // Clear QR code after connection
                    last_seen: new Date()
                });

                // Update client status
                if (this.clients.has(sessionId)) {
                    this.clients.get(sessionId).status = 'connected';
                }

                console.log(`WhatsApp client ready for session ${sessionId} - ${clientInfo.pushname}`);
            } catch (error) {
                console.error('Error updating client status:', error);
            }
        });

        // Client authentication failure
        client.on('auth_failure', async (msg) => {
            console.log(`Authentication failed for session ${sessionId}:`, msg);
            const deviceId = await this.getDeviceIdBySessionId(sessionId);
            await deviceQueries.updateDevice(deviceId, { status: 'error' });
        });

        // Client disconnected
        client.on('disconnected', async (reason) => {
            console.log(`Client disconnected for session ${sessionId}:`, reason);
            const deviceId = await this.getDeviceIdBySessionId(sessionId);
            await deviceQueries.updateDevice(deviceId, { status: 'disconnected' });
            
            // Remove from active clients
            this.clients.delete(sessionId);
            this.qrCodes.delete(sessionId);
        });

        // Incoming messages
        client.on('message', async (message) => {
            try {
                await this.handleIncomingMessage(message, sessionId);
            } catch (error) {
                console.error('Error handling incoming message:', error);
            }
        });

        // Message sent
        client.on('message_create', async (message) => {
            if (message.fromMe) {
                try {
                    await this.logOutgoingMessage(message, sessionId);
                } catch (error) {
                    console.error('Error logging outgoing message:', error);
                }
            }
        });
    }

    async handleIncomingMessage(message, sessionId) {
        const deviceId = await this.getDeviceIdBySessionId(sessionId);
        const fromNumber = message.from.replace('@c.us', '');
        
        // Check if sender is blocked
        const isBlocked = await blocklistQueries.isBlocked(deviceId, fromNumber);
        
        if (isBlocked) {
            console.log(`Blocked message from ${fromNumber} on session ${sessionId}`);
            return;
        }

        // Log the message
        await messageQueries.logMessage(
            deviceId,
            fromNumber,
            message.to.replace('@c.us', ''),
            this.getMessageType(message),
            message.body || '[Media]'
        );

        // Here you can add custom bot logic
        // For now, we'll just log the message
        console.log(`Message received on ${sessionId}: ${message.body}`);
    }

    async logOutgoingMessage(message, sessionId) {
        const deviceId = await this.getDeviceIdBySessionId(sessionId);
        
        await messageQueries.logMessage(
            deviceId,
            message.from.replace('@c.us', ''),
            message.to.replace('@c.us', ''),
            this.getMessageType(message),
            message.body || '[Media]'
        );
    }

    getMessageType(message) {
        if (message.hasMedia) {
            const media = message.media;
            if (media.mimetype.startsWith('image/')) return 'image';
            if (media.mimetype.startsWith('video/')) return 'video';
            if (media.mimetype.startsWith('audio/')) return 'audio';
            return 'document';
        }
        return 'text';
    }

    async getDeviceIdBySessionId(sessionId) {
        const device = await deviceQueries.findBySessionId(sessionId);
        return device ? device.id : null;
    }

    // Get QR code for a session
    getQRCode(sessionId) {
        return this.qrCodes.get(sessionId);
    }

    // Send message through a specific client
    async sendMessage(sessionId, to, message) {
        try {
            const clientData = this.clients.get(sessionId);
            if (!clientData || clientData.status !== 'connected') {
                throw new Error('Client not connected');
            }

            const client = clientData.client;
            const chatId = to.includes('@') ? to : `${to}@c.us`;
            
            await client.sendMessage(chatId, message);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Get client status
    getClientStatus(sessionId) {
        const clientData = this.clients.get(sessionId);
        return clientData ? clientData.status : 'not_found';
    }

    // Disconnect and remove client
    async disconnectClient(sessionId) {
        try {
            const clientData = this.clients.get(sessionId);
            if (clientData) {
                await clientData.client.destroy();
                this.clients.delete(sessionId);
                this.qrCodes.delete(sessionId);
                
                // Update database
                const deviceId = await this.getDeviceIdBySessionId(sessionId);
                if (deviceId) {
                    await deviceQueries.updateDevice(deviceId, { status: 'disconnected' });
                }
            }
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Get all active clients for admin
    getActiveClients() {
        const activeClients = [];
        for (const [sessionId, clientData] of this.clients.entries()) {
            activeClients.push({
                sessionId,
                userId: clientData.userId,
                deviceName: clientData.deviceName,
                status: clientData.status
            });
        }
        return activeClients;
    }

    // Restart client
    async restartClient(sessionId) {
        await this.disconnectClient(sessionId);
        
        // Get device info from database
        const device = await deviceQueries.findBySessionId(sessionId);
        if (device) {
            return await this.createClient(sessionId, device.device_name, device.user_id);
        }
        
        return { success: false, error: 'Device not found' };
    }

    // Clean up sessions directory
    async cleanupSessions() {
        try {
            const files = await fs.readdir(this.sessionsPath);
            const activeSessions = new Set(this.clients.keys());
            
            for (const file of files) {
                const sessionId = file.replace('session-', '').replace('.zip', '');
                if (!activeSessions.has(sessionId)) {
                    const filePath = path.join(this.sessionsPath, file);
                    await fs.unlink(filePath);
                    console.log(`Cleaned up session file: ${file}`);
                }
            }
        } catch (error) {
            console.error('Error cleaning up sessions:', error);
        }
    }

    // Initialize existing devices on startup
    async initializeExistingDevices() {
        try {
            console.log('Skipping WhatsApp device initialization for now...');
            // Note: WhatsApp client initialization is skipped during server startup
            // Devices will be initialized when users try to connect them
            return;
            
            // This would run once WhatsApp integration is fully configured:
            // const devices = await deviceQueries.getAllDevices();
            // for (const device of devices) {
            //     if (device.status === 'connected') {
            //         console.log(`Reinitializing device: ${device.session_id}`);
            //         await this.createClient(device.session_id, device.device_name, device.user_id);
            //     }
            // }
        } catch (error) {
            console.error('Error initializing existing devices:', error);
        }
    }
}

// Singleton instance
const whatsappService = new WhatsAppService();

module.exports = whatsappService;
