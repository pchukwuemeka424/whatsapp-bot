# WhatsApp Bot Manager

A comprehensive multi-user WhatsApp device management system with QR code authentication, blocklist management, and real-time monitoring capabilities.

## 🌟 Features

### 👥 Multi-User Support
- User registration and authentication
- Each user can link up to 3 WhatsApp devices
- Individual device management per user
- Secure session management

### 📱 Device Management
- QR code-based device linking
- Real-time device status monitoring
- Device disconnection and deletion
- Session persistence across server restarts

### 🚫 Blocklist Management
- Add/remove blocked contacts per device
- Contact name and reason tracking
- Automatic message blocking
- Bulk blocklist operations

### 🔧 Admin Panel
- Comprehensive admin dashboard
- User and device monitoring
- System statistics and analytics
- Device control and management
- Message logging and monitoring

### 🔒 Security Features
- Secure password hashing (bcrypt)
- Session-based authentication
- Rate limiting
- CSRF protection
- Admin access controls

## 🛠️ Tech Stack

- **Backend**: Node.js, Express.js
- **Frontend**: EJS templates, Bootstrap 5
- **Database**: MySQL/MariaDB
- **WhatsApp Integration**: whatsapp-web.js
- **Real-time Communication**: Socket.IO
- **Security**: Helmet, bcrypt, express-session
- **QR Code Generation**: qrcode

## 📋 Prerequisites

- Node.js 14.x or higher
- MySQL 5.7+ or MariaDB 10.3+
- npm or yarn package manager

## 🚀 Quick Start

### 1. Installation

```bash
# Clone the repository
git clone <repository-url>
cd whatsapp-bot

# Install dependencies
npm install
```

### 2. Configuration

```bash
# Copy and edit configuration file
cp config.env.example config.env

# Edit config.env with your settings
nano config.env
```

**Required Configuration:**
```env
# Database Configuration
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=whatsapp_bot_manager

# Session Configuration
SESSION_SECRET=your_super_secret_session_key_here

# Server Configuration
PORT=3000
NODE_ENV=development

# Admin Configuration
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin123
```

### 3. Database Setup

```bash
# Run the setup script
npm run setup
```

This will:
- Create the database and tables
- Set up the admin user
- Create necessary directories
- Verify the configuration

### 4. Start the Server

```bash
# Development mode (with auto-restart)
npm run dev

# Production mode
npm start
```

The application will be available at: `http://localhost:3000`

## 📖 Usage Guide

### User Portal

1. **Registration**: Create a new user account at `/register`
2. **Login**: Access your dashboard at `/login`
3. **Add Device**: Link a WhatsApp device using QR code
4. **Manage Devices**: Monitor status, manage blocklists, send messages
5. **Blocklist Management**: Add/remove blocked contacts

### Admin Portal

1. **Access**: Login at `/admin/login` with admin credentials
2. **Dashboard**: View system statistics and recent activity
3. **User Management**: Monitor and manage all users
4. **Device Management**: Control all linked devices
5. **System Monitoring**: Real-time device status and logs

### QR Code Linking Process

1. Navigate to "Add Device" in user dashboard
2. Enter a device name and submit
3. Scan the QR code with WhatsApp on your phone:
   - Open WhatsApp → Settings → Linked Devices
   - Tap "Link a Device"
   - Point camera at QR code
4. Device will connect automatically

## 🏗️ Project Structure

```
whatsapp-bot/
├── routes/                 # Express route handlers
│   ├── auth.js            # Authentication routes
│   ├── user.js            # User dashboard routes
│   ├── admin.js           # Admin panel routes
│   └── api.js             # API endpoints
├── views/                  # EJS templates
│   ├── partials/          # Reusable template parts
│   ├── auth/              # Authentication pages
│   ├── user/              # User dashboard pages
│   └── admin/             # Admin panel pages
├── sessions/              # WhatsApp session data
├── public/                # Static assets
├── auth.js                # Authentication logic
├── database.js            # Database connection and queries
├── whatsapp-service.js    # WhatsApp client management
├── server.js              # Main application server
├── setup.js               # Database setup script
├── schema.sql             # Database schema
└── package.json           # Project dependencies
```

## 🔐 Security Considerations

### Authentication
- Passwords are hashed using bcrypt with salt rounds
- Session-based authentication with secure cookies
- CSRF protection enabled
- Rate limiting on all endpoints

### Admin Security
- Separate admin authentication system
- Admin actions are logged
- Secure admin panel access
- Environment-based admin credentials

### Data Protection
- Database queries use prepared statements
- Input validation and sanitization
- Secure session storage
- HTTPS recommended for production

## 📊 Database Schema

### Users Table
- User registration and profile data
- Password hashing and authentication
- Account status management

### WhatsApp Devices Table
- Device linking and session management
- QR code storage and status tracking
- Phone number and connection data

### Blocklists Table
- Per-device contact blocking
- Contact names and block reasons
- Relationship with devices

### Message Logs Table
- Message monitoring and logging
- Admin oversight capabilities
- Device activity tracking

### Admin Users Table
- Admin authentication and roles
- Separate from regular users
- Enhanced security features

## 🚀 Production Deployment

### Environment Setup
```bash
# Set production environment
NODE_ENV=production

# Use strong session secret
SESSION_SECRET=your_very_long_random_string

# Configure production database
DB_HOST=your_production_db_host
DB_PASSWORD=strong_database_password
```

### Security Checklist
- [ ] Change default admin credentials
- [ ] Use HTTPS/SSL certificates
- [ ] Configure firewall rules
- [ ] Set up database backups
- [ ] Monitor logs and alerts
- [ ] Regular security updates

### Process Management
```bash
# Using PM2 for production
npm install -g pm2
pm2 start server.js --name "whatsapp-bot"
pm2 startup
pm2 save
```

## 🔧 API Endpoints

### Authentication
- `POST /auth/register` - User registration
- `POST /auth/login` - User login
- `POST /auth/admin/login` - Admin login
- `POST /auth/logout` - User logout

### User API
- `GET /user/dashboard` - User dashboard
- `POST /user/devices/add` - Add new device
- `GET /user/devices/:sessionId/qr` - QR code page
- `POST /user/devices/:deviceId/blocklist/add` - Add to blocklist

### Admin API
- `GET /admin/dashboard` - Admin dashboard
- `GET /admin/users` - User management
- `GET /admin/devices` - Device management
- `POST /admin/api/devices/:deviceId/restart` - Restart device

### Real-time API
- `GET /api/qr/:sessionId` - Get QR code
- `GET /api/status/:sessionId` - Get device status
- `POST /api/refresh-qr/:sessionId` - Refresh QR code

## 🐛 Troubleshooting

### Common Issues

**Database Connection Failed**
- Check MySQL/MariaDB is running
- Verify credentials in config.env
- Ensure database exists and is accessible

**QR Code Not Generating**
- Check WhatsApp service status
- Verify sessions directory permissions
- Restart the application

**Device Not Connecting**
- Ensure WhatsApp is updated on phone
- Check internet connectivity
- Try refreshing QR code

**Session Errors**
- Clear sessions directory
- Restart application
- Check session secret configuration

### Logs and Monitoring
```bash
# View application logs
npm run logs

# Check database connections
npm run db-status

# Monitor WhatsApp sessions
npm run sessions-status
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## ⚠️ Disclaimer

This project is for educational and legitimate business purposes only. Users are responsible for complying with WhatsApp's Terms of Service and applicable laws. The developers are not responsible for misuse of this software.

## 📞 Support

For support and questions:
- Create an issue on GitHub
- Check the troubleshooting section
- Review the documentation

---

**Made with ❤️ for the WhatsApp automation community**
