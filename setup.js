#!/usr/bin/env node

const Database = require('./database');
const fs = require('fs');
const path = require('path');

async function setup() {
    console.log('🚀 Setting up WhatsApp Bot Manager...\n');

    try {
        // Create necessary directories
        const directories = ['sessions', 'logs'];
        directories.forEach(dir => {
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
                console.log(`✅ Created directory: ${dir}`);
            }
        });

        // Copy environment file if it doesn't exist
        if (!fs.existsSync('.env')) {
            if (fs.existsSync('config.env.example')) {
                fs.copyFileSync('config.env.example', '.env');
                console.log('✅ Created .env file from example');
                console.log('⚠️  Please edit .env file with your configuration');
            }
        }

        // Initialize database
        console.log('\n📊 Initializing database...');
        const database = new Database();
        await database.initialize();
        
        // Give some time before closing database
        setTimeout(() => {
            try {
                database.close();
            } catch (error) {
                // Ignore close errors during setup
            }
        }, 1000);
        
        console.log('✅ Database initialized successfully');

        console.log('\n🎉 Setup completed successfully!');
        console.log('\nNext steps:');
        console.log('1. Edit the .env file with your configuration');
        console.log('2. Run: npm start');
        console.log('3. Open: http://localhost:3000');
        console.log('\nDefault admin credentials:');
        console.log('Email: admin@example.com');
        console.log('Password: admin123');
        console.log('\n⚠️  Please change the admin password after first login!');

    } catch (error) {
        console.error('❌ Setup failed:', error);
        process.exit(1);
    }
}

if (require.main === module) {
    setup();
}

module.exports = setup;
