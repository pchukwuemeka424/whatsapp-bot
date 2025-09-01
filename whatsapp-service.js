const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const QRCode = require('qrcode');
const path = require('path');
const fs = require('fs').promises;
const { deviceQueries, blocklistQueries, messageQueries, blockedWordsQueries, warningQueries } = require('./database');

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
                console.error('WhatsApp client dependencies not available');
                console.log('Client available:', !!Client);
                console.log('LocalAuth available:', !!LocalAuth);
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
        
        console.log(`📨 Processing incoming message:`);
        console.log(`   Device ID: ${deviceId}`);
        console.log(`   From: ${fromNumber}`);
        console.log(`   Session: ${sessionId}`);
        console.log(`   Message: "${message.body}"`);
        
        // Check if sender is blocked
        const isBlocked = await blocklistQueries.isBlocked(deviceId, fromNumber);
        
        if (isBlocked) {
            console.log(`Blocked message from ${fromNumber} on session ${sessionId}`);
            return;
        }

        // Check for blocked words if message has text content
        let messageContent = message.body || '[Media]';
        let processedContent = messageContent;
        let wasFiltered = false;
        
        if (message.body && message.body.trim()) {
            console.log(`🔍 Checking for blocked words in: "${message.body}"`);
            const blockedWordViolations = await blockedWordsQueries.checkBlockedWords(deviceId, message.body);
            console.log(`🔍 Found ${blockedWordViolations.length} violations`);
            
            if (blockedWordViolations.length > 0) {
                wasFiltered = true;
                console.log(`🚨 Blocked words detected in message from ${fromNumber} on session ${sessionId}:`, 
                    blockedWordViolations.map(v => v.word));
                
                // Process each violation based on action
                for (const violation of blockedWordViolations) {
                    switch (violation.action) {
                        case 'block':
                            // Block the entire message
                            console.log(`Message blocked due to word: ${violation.word}`);
                            
                            // Log the blocked message for monitoring
                            await messageQueries.logMessage(
                                deviceId,
                                fromNumber,
                                message.to.replace('@c.us', ''),
                                this.getMessageType(message),
                                `[BLOCKED: ${violation.word}] ${messageContent}`
                            );
                            
                            // Log the warning/block in the warnings table
                            let blockNotificationSent = false;
                            try {
                                const clientData = this.clients.get(sessionId);
                                if (clientData && clientData.status === 'connected') {
                                    const blockMessage = `🚫 MESSAGE BLOCKED\n\nYour message was blocked due to inappropriate content ("${violation.word}").\n\n📋 Reason: Violates content policy\n⏰ Time: ${new Date().toLocaleString()}\n\n💡 Tip: Please review your message and send appropriate content only.`;
                                    await clientData.client.sendMessage(message.from, blockMessage);
                                    blockNotificationSent = true;
                                }
                            } catch (error) {
                                console.error('Error sending block notification:', error);
                            }
                            
                            // Log the blocking action
                            await warningQueries.logWarning(
                                deviceId,
                                fromNumber,
                                violation.id,
                                violation.word,
                                'block',
                                messageContent,
                                '[MESSAGE BLOCKED]',
                                blockNotificationSent
                            );
                            
                            return; // Don't process the message further
                            
                        case 'warn':
                            // Log the warning but allow the message through
                            console.log(`Warning: Detected potentially inappropriate word: ${violation.word}`);
                            
                            // Send warning message to sender
                            let warningSent = false;
                            try {
                                const clientData = this.clients.get(sessionId);
                                if (clientData && clientData.status === 'connected') {
                                    const warningMessage = `⚠️ WARNING: Your message contains flagged content ("${violation.word}"). Please be mindful of your language. This has been logged for review.`;
                                    await clientData.client.sendMessage(message.from, warningMessage);
                                    warningSent = true;
                                }
                            } catch (error) {
                                console.error('Error sending warning notification:', error);
                            }
                            
                            // Log the warning with details
                            await messageQueries.logMessage(
                                deviceId,
                                fromNumber,
                                message.to.replace('@c.us', ''),
                                'warning',
                                `[WARNING: ${violation.word}] ${messageContent}`
                            );
                            
                            // Log the warning action
                            await warningQueries.logWarning(
                                deviceId,
                                fromNumber,
                                violation.id,
                                violation.word,
                                'warn',
                                messageContent,
                                messageContent, // Keep original for warnings
                                warningSent
                            );
                            
                            // Allow message through but mark as flagged
                            processedContent = messageContent; // Keep original content
                            break;
                            
                        case 'replace':
                            // Replace the word with the replacement text
                            const replacementText = violation.replacement_text || '[CENSORED]';
                            if (violation.is_exact_match) {
                                const regex = new RegExp(`\\b${this.escapeRegex(violation.word)}\\b`, 
                                    violation.is_case_sensitive ? 'g' : 'gi');
                                processedContent = processedContent.replace(regex, replacementText);
                            } else {
                                const searchText = violation.is_case_sensitive ? violation.word : violation.word.toLowerCase();
                                const contentToSearch = violation.is_case_sensitive ? processedContent : processedContent.toLowerCase();
                                const index = contentToSearch.indexOf(searchText);
                                if (index !== -1) {
                                    processedContent = processedContent.substring(0, index) + 
                                        replacementText + 
                                        processedContent.substring(index + violation.word.length);
                                }
                            }
                            console.log(`Replaced word "${violation.word}" with "${replacementText}"`);
                            
                            // Log the replacement action
                            await warningQueries.logWarning(
                                deviceId,
                                fromNumber,
                                violation.id,
                                violation.word,
                                'replace',
                                messageContent,
                                processedContent,
                                false // No warning sent for replacements
                            );
                            break;
                    }
                }
            }
        }

        // Log the message (with any modifications)
        await messageQueries.logMessage(
            deviceId,
            fromNumber,
            message.to.replace('@c.us', ''),
            this.getMessageType(message),
            wasFiltered ? `[FILTERED] ${processedContent}` : messageContent
        );

        // Here you can add custom bot logic
        // For now, we'll just log the message
        console.log(`Message received on ${sessionId}: ${processedContent}`);
        
        // If content was replaced, you might want to send the modified version
        // This is optional and depends on your use case
        if (wasFiltered && blockedWordViolations.some(v => v.action === 'replace')) {
            console.log(`Original: ${messageContent}`);
            console.log(`Filtered: ${processedContent}`);
        }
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

    // Helper function to escape regex special characters
    escapeRegex(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
        console.log('Restarting client for session:', sessionId);
        
        try {
            // Disconnect existing client
            console.log('Disconnecting existing client...');
            const disconnectResult = await this.disconnectClient(sessionId);
            console.log('Disconnect result:', disconnectResult);
            
            // Get device info from database
            console.log('Looking up device by session ID:', sessionId);
            const device = await deviceQueries.findBySessionId(sessionId);
            console.log('Device found:', device);
            
            if (device) {
                console.log('Creating new client for device:', device.device_name);
                const createResult = await this.createClient(sessionId, device.device_name, device.user_id);
                console.log('Create client result:', createResult);
                return createResult;
            }
            
            console.log('Device not found for session ID:', sessionId);
            return { success: false, error: 'Device not found' };
        } catch (error) {
            console.error('Error in restartClient:', error);
            return { success: false, error: error.message };
        }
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
            console.log('🔄 Initializing existing WhatsApp devices...');
            
            const devices = await deviceQueries.getAllDevices();
            console.log(`📱 Found ${devices.length} devices to initialize`);
            
            for (const device of devices) {
                if (device.status === 'connected') {
                    console.log(`🔌 Reinitializing device: ${device.device_name} (${device.session_id})`);
                    
                    try {
                        // Don't await this to avoid blocking startup
                        this.createClient(device.session_id, device.device_name, device.user_id)
                            .then(result => {
                                if (result.success) {
                                    console.log(`✅ Device ${device.device_name} reconnected successfully`);
                                } else {
                                    console.log(`❌ Failed to reconnect device ${device.device_name}: ${result.error}`);
                                }
                            })
                            .catch(error => {
                                console.log(`❌ Error reconnecting device ${device.device_name}:`, error.message);
                            });
                    } catch (error) {
                        console.log(`❌ Error starting reconnection for device ${device.device_name}:`, error.message);
                    }
                } else {
                    console.log(`⏸️ Skipping device ${device.device_name} (status: ${device.status})`);
                }
            }
            
            console.log('🎯 Device initialization process started (running in background)');
        } catch (error) {
            console.error('❌ Error initializing existing devices:', error);
        }
    }
}

// Singleton instance
const whatsappService = new WhatsAppService();

module.exports = whatsappService;
