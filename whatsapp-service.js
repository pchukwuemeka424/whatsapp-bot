const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

class WhatsAppService {
    constructor(database, socketIO) {
        this.db = database;
        this.io = socketIO;
        this.clients = new Map(); // Map of sessionId -> WhatsApp Client
        this.qrCodes = new Map(); // Map of sessionId -> QR Code data
        this.sessionPath = process.env.WHATSAPP_SESSION_PATH || './sessions';
        
        // Ensure sessions directory exists
        if (!fs.existsSync(this.sessionPath)) {
            fs.mkdirSync(this.sessionPath, { recursive: true });
        }
    }

    // Create a new WhatsApp client for a user
    async createClient(userId, deviceName) {
        try {
            const sessionId = uuidv4();
            const sessionDir = path.join(this.sessionPath, sessionId);

            // Create device record in database
            const device = await this.db.createWhatsAppDevice({
                userId,
                deviceName,
                sessionId
            });

            // Create WhatsApp client with local authentication
            const client = new Client({
                authStrategy: new LocalAuth({
                    clientId: sessionId,
                    dataPath: sessionDir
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
                        '--single-process',
                        '--disable-gpu'
                    ]
                }
            });

            // Store client reference
            this.clients.set(sessionId, client);

            // Set up event handlers
            this.setupClientEvents(client, sessionId, userId);

            // Initialize client
            await client.initialize();

            return {
                success: true,
                sessionId,
                deviceId: device.id,
                message: 'WhatsApp client created successfully. Waiting for QR code...'
            };
        } catch (error) {
            console.error('Error creating WhatsApp client:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Set up event handlers for WhatsApp client
    setupClientEvents(client, sessionId, userId) {
        // QR Code generation
        client.on('qr', async (qr) => {
            try {
                console.log(`QR Code generated for session: ${sessionId}`);
                
                // Generate QR code image
                const qrCodeDataURL = await QRCode.toDataURL(qr, {
                    width: 300,
                    margin: 2,
                    color: {
                        dark: '#000000',
                        light: '#FFFFFF'
                    }
                });

                // Store QR code in memory and database
                this.qrCodes.set(sessionId, qrCodeDataURL);
                await this.db.updateDeviceStatus(sessionId, {
                    qr_code: qrCodeDataURL
                });

                // Emit QR code to user via socket
                this.io.to(`user_${userId}`).emit('qr_code', {
                    sessionId,
                    qrCode: qrCodeDataURL
                });

                console.log(`QR Code sent to user ${userId} for session ${sessionId}`);
            } catch (error) {
                console.error('Error handling QR code:', error);
            }
        });

        // Client ready
        client.on('ready', async () => {
            try {
                console.log(`WhatsApp client ready for session: ${sessionId}`);
                
                const clientInfo = client.info;
                await this.db.updateDeviceStatus(sessionId, {
                    is_connected: 1,
                    phone_number: clientInfo.wid.user,
                    device_info: JSON.stringify(clientInfo),
                    qr_code: null // Clear QR code after successful connection
                });

                // Clear QR code from memory
                this.qrCodes.delete(sessionId);

                // Notify user via socket
                this.io.to(`user_${userId}`).emit('device_connected', {
                    sessionId,
                    phoneNumber: clientInfo.wid.user,
                    deviceInfo: clientInfo
                });

                console.log(`Device connected for user ${userId}: ${clientInfo.wid.user}`);
            } catch (error) {
                console.error('Error handling client ready:', error);
            }
        });

        // Authentication failure
        client.on('auth_failure', async (msg) => {
            console.log(`Authentication failed for session ${sessionId}:`, msg);
            
            await this.db.updateDeviceStatus(sessionId, {
                is_connected: 0
            });

            this.io.to(`user_${userId}`).emit('auth_failure', {
                sessionId,
                message: msg
            });
        });

        // Client disconnected
        client.on('disconnected', async (reason) => {
            console.log(`Client disconnected for session ${sessionId}:`, reason);
            
            await this.db.updateDeviceStatus(sessionId, {
                is_connected: 0
            });

            // Remove client from active clients
            this.clients.delete(sessionId);
            this.qrCodes.delete(sessionId);

            this.io.to(`user_${userId}`).emit('device_disconnected', {
                sessionId,
                reason
            });
        });

        // Handle incoming messages
        client.on('message', async (message) => {
            try {
                await this.handleIncomingMessage(message, sessionId, userId);
            } catch (error) {
                console.error('Error handling incoming message:', error);
            }
        });

        // Handle message creation (outgoing messages)
        client.on('message_create', async (message) => {
            try {
                await this.handleOutgoingMessage(message, sessionId, userId);
            } catch (error) {
                console.error('Error handling outgoing message:', error);
            }
        });
    }

    // Handle incoming messages with word filtering
    async handleIncomingMessage(message, sessionId, userId) {
        try {
            const device = await this.db.getDeviceBySessionId(sessionId);
            if (!device) return;

            // Get user's blocked words
            const blockedWords = await this.db.getUserBlockedWords(userId);
            const blockedWordList = blockedWords.map(bw => bw.word.toLowerCase());

            // Check if message contains blocked words
            const messageText = message.body.toLowerCase();
            const foundBlockedWords = blockedWordList.filter(word => 
                messageText.includes(word)
            );

            const isBlocked = foundBlockedWords.length > 0;

            // Log the message
            await this.db.logMessage({
                deviceId: device.id,
                messageId: message.id._serialized,
                fromNumber: message.from,
                toNumber: message.to,
                messageBody: message.body,
                messageType: message.type,
                blocked: isBlocked,
                blockedWords: isBlocked ? foundBlockedWords.join(', ') : null
            });

            // If message is blocked, delete it or respond with warning
            if (isBlocked && !message.fromMe) {
                console.log(`Blocked message from ${message.from} containing words: ${foundBlockedWords.join(', ')}`);
                
                // Send auto-reply about blocked content
                const warningMessage = `⚠️ Your message contains blocked content and has been filtered. Blocked words: ${foundBlockedWords.join(', ')}`;
                await message.reply(warningMessage);

                // Notify user via socket
                this.io.to(`user_${userId}`).emit('message_blocked', {
                    sessionId,
                    from: message.from,
                    blockedWords: foundBlockedWords,
                    originalMessage: message.body,
                    timestamp: new Date()
                });
            } else {
                // Log normal message activity
                this.io.to(`user_${userId}`).emit('message_received', {
                    sessionId,
                    from: message.from,
                    body: message.body,
                    type: message.type,
                    timestamp: new Date()
                });
            }
        } catch (error) {
            console.error('Error handling incoming message:', error);
        }
    }

    // Handle outgoing messages
    async handleOutgoingMessage(message, sessionId, userId) {
        try {
            const device = await this.db.getDeviceBySessionId(sessionId);
            if (!device) return;

            // Log outgoing message
            await this.db.logMessage({
                deviceId: device.id,
                messageId: message.id._serialized,
                fromNumber: message.from,
                toNumber: message.to,
                messageBody: message.body,
                messageType: message.type,
                blocked: false
            });

            // Notify user via socket
            this.io.to(`user_${userId}`).emit('message_sent', {
                sessionId,
                to: message.to,
                body: message.body,
                type: message.type,
                timestamp: new Date()
            });
        } catch (error) {
            console.error('Error handling outgoing message:', error);
        }
    }

    // Get QR code for a session
    getQRCode(sessionId) {
        return this.qrCodes.get(sessionId);
    }

    // Check if client is ready
    isClientReady(sessionId) {
        const client = this.clients.get(sessionId);
        return client && client.info;
    }

    // Send message through a specific client
    async sendMessage(sessionId, to, message) {
        try {
            const client = this.clients.get(sessionId);
            if (!client || !client.info) {
                throw new Error('Client not ready or not found');
            }

            const chatId = to.includes('@') ? to : `${to}@c.us`;
            const sentMessage = await client.sendMessage(chatId, message);
            
            return {
                success: true,
                messageId: sentMessage.id._serialized
            };
        } catch (error) {
            console.error('Error sending message:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Disconnect a specific client
    async disconnectClient(sessionId) {
        try {
            const client = this.clients.get(sessionId);
            if (client) {
                await client.destroy();
                this.clients.delete(sessionId);
                this.qrCodes.delete(sessionId);
                
                // Update database
                await this.db.updateDeviceStatus(sessionId, {
                    is_connected: 0
                });
                
                return { success: true };
            }
            return { success: false, error: 'Client not found' };
        } catch (error) {
            console.error('Error disconnecting client:', error);
            return { success: false, error: error.message };
        }
    }

    // Get all active clients
    getActiveClients() {
        const activeClients = [];
        for (const [sessionId, client] of this.clients.entries()) {
            if (client.info) {
                activeClients.push({
                    sessionId,
                    phoneNumber: client.info.wid.user,
                    isReady: true
                });
            }
        }
        return activeClients;
    }

    // Restart a client
    async restartClient(sessionId) {
        try {
            // Disconnect existing client
            await this.disconnectClient(sessionId);
            
            // Get device info from database
            const device = await this.db.getDeviceBySessionId(sessionId);
            if (!device) {
                throw new Error('Device not found');
            }

            // Create new client
            return await this.createClient(device.user_id, device.device_name);
        } catch (error) {
            console.error('Error restarting client:', error);
            return { success: false, error: error.message };
        }
    }

    // Clean up all clients
    async shutdown() {
        console.log('Shutting down WhatsApp service...');
        
        for (const [sessionId, client] of this.clients.entries()) {
            try {
                await client.destroy();
                console.log(`Client ${sessionId} destroyed`);
            } catch (error) {
                console.error(`Error destroying client ${sessionId}:`, error);
            }
        }
        
        this.clients.clear();
        this.qrCodes.clear();
        console.log('WhatsApp service shutdown complete');
    }

    // Get client info
    async getClientInfo(sessionId) {
        try {
            const client = this.clients.get(sessionId);
            if (!client || !client.info) {
                return { success: false, error: 'Client not ready or not found' };
            }

            const info = client.info;
            return {
                success: true,
                info: {
                    phoneNumber: info.wid.user,
                    pushname: info.pushname,
                    platform: info.platform,
                    connected: true
                }
            };
        } catch (error) {
            console.error('Error getting client info:', error);
            return { success: false, error: error.message };
        }
    }
}

module.exports = WhatsAppService;
