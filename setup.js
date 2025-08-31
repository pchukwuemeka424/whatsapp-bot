const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { hashPassword } = require('./auth');

// Load environment variables
require('dotenv').config({ path: './config.env' });

async function setupDatabase() {
    console.log('🔧 Starting WhatsApp Bot Manager Setup...\n');
    
    try {
        // Check if config file exists
        if (!fs.existsSync('./config.env')) {
            console.log('⚠️  Config file not found. Creating from example...');
            
            if (fs.existsSync('./config.env.example')) {
                fs.copyFileSync('./config.env.example', './config.env');
                console.log('✅ Config file created. Please edit config.env with your settings.\n');
                console.log('📝 Required configurations:');
                console.log('   - Database connection settings');
                console.log('   - Session secret');
                console.log('   - Admin credentials\n');
                console.log('After configuring, run: npm run setup\n');
                return;
            } else {
                throw new Error('config.env.example file not found');
            }
        }
        
        // Create database connection (without database selected)
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || ''
        });
        
        console.log('📊 Creating database...');
        
        // Create database if it doesn't exist
        const dbName = process.env.DB_NAME || 'whatsapp_bot_manager';
        await connection.query(`CREATE DATABASE IF NOT EXISTS ${dbName}`);
        await connection.query(`USE ${dbName}`);
        
        console.log(`✅ Database '${dbName}' created/verified`);
        
        // Read and execute schema
        const schemaPath = path.join(__dirname, 'schema.sql');
        if (!fs.existsSync(schemaPath)) {
            throw new Error('schema.sql file not found');
        }
        
        console.log('📋 Executing database schema...');
        const schema = fs.readFileSync(schemaPath, 'utf8');
        
        // Split schema into individual statements
        const statements = schema.split(';').filter(stmt => stmt.trim().length > 0);
        
        for (const statement of statements) {
            if (statement.trim()) {
                await connection.query(statement);
            }
        }
        
        console.log('✅ Database schema executed successfully');
        
        // Create admin user if specified in environment
        const adminUsername = process.env.ADMIN_USERNAME;
        const adminPassword = process.env.ADMIN_PASSWORD;
        
        if (adminUsername && adminPassword) {
            console.log('👤 Setting up admin user...');
            
            // Check if admin user already exists
            const [existingAdmin] = await connection.query(
                'SELECT id FROM admin_users WHERE username = ?',
                [adminUsername]
            );
            
            if (existingAdmin.length === 0) {
                const hashedPassword = await hashPassword(adminPassword);
                await connection.query(
                    'INSERT INTO admin_users (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)',
                    [adminUsername, hashedPassword, 'System Administrator', 'super_admin']
                );
                console.log(`✅ Admin user '${adminUsername}' created`);
            } else {
                console.log(`ℹ️  Admin user '${adminUsername}' already exists`);
            }
        }
        
        // Create necessary directories
        console.log('📁 Creating application directories...');
        
        const directories = [
            './sessions',
            './public',
            './public/uploads',
            './logs'
        ];
        
        for (const dir of directories) {
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
                console.log(`   ✅ Created directory: ${dir}`);
            } else {
                console.log(`   ℹ️  Directory exists: ${dir}`);
            }
        }
        
        // Create .gitignore if it doesn't exist
        const gitignoreContent = `# Dependencies
node_modules/
npm-debug.log*

# Environment variables
config.env
.env

# Sessions and uploads
sessions/
public/uploads/
logs/

# OS generated files
.DS_Store
.DS_Store?
._*
.Spotlight-V100
.Trashes
ehthumbs.db
Thumbs.db

# IDE files
.vscode/
.idea/
*.swp
*.swo

# Runtime files
*.pid
*.log
`;
        
        if (!fs.existsSync('.gitignore')) {
            fs.writeFileSync('.gitignore', gitignoreContent);
            console.log('✅ Created .gitignore file');
        }
        
        await connection.end();
        
        console.log('\n🎉 Setup completed successfully!\n');
        console.log('📋 Next steps:');
        console.log('   1. Install dependencies: npm install');
        console.log('   2. Start the server: npm start');
        console.log('   3. Open your browser: http://localhost:' + (process.env.PORT || 3000));
        console.log('\n🔑 Default admin credentials:');
        console.log(`   Username: ${adminUsername || 'admin'}`);
        console.log(`   Password: ${adminPassword || 'admin123'}`);
        console.log('\n⚠️  Remember to change the default admin password after first login!');
        
    } catch (error) {
        console.error('❌ Setup failed:', error.message);
        console.log('\n🔧 Troubleshooting:');
        console.log('   1. Check your database connection settings in config.env');
        console.log('   2. Ensure MySQL/MariaDB is running');
        console.log('   3. Verify database user has necessary privileges');
        console.log('   4. Check if the database already exists and has conflicting data');
        process.exit(1);
    }
}

// Check Node.js version
function checkNodeVersion() {
    const requiredVersion = 14;
    const currentVersion = parseInt(process.version.slice(1).split('.')[0]);
    
    if (currentVersion < requiredVersion) {
        console.error(`❌ Node.js version ${requiredVersion} or higher is required. Current version: ${process.version}`);
        process.exit(1);
    }
}

// Check if npm packages are installed
function checkDependencies() {
    if (!fs.existsSync('./node_modules')) {
        console.log('📦 Installing dependencies...');
        console.log('Please run: npm install');
        process.exit(1);
    }
}

// Main setup function
async function main() {
    console.log('🚀 WhatsApp Bot Manager Setup\n');
    
    checkNodeVersion();
    
    if (process.argv.includes('--skip-deps')) {
        console.log('⚠️  Skipping dependency check...\n');
    } else {
        checkDependencies();
    }
    
    await setupDatabase();
}

// Run setup
if (require.main === module) {
    main().catch(error => {
        console.error('❌ Fatal error during setup:', error);
        process.exit(1);
    });
}

module.exports = { setupDatabase };
