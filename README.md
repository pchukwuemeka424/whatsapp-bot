# WhatsApp Bot Manager

A powerful multi-user WhatsApp bot system with message filtering, user management, and admin controls. Built with Node.js, WhatsApp Web.js, and modern web technologies.

## Features

### 🎯 Core Features
- **Multi-user Support**: Each user gets unique QR codes to link their WhatsApp accounts
- **Message Filtering**: Block specific words and phrases from incoming messages
- **Real-time Dashboard**: Monitor all connected devices and message activity
- **Admin Panel**: Manage users, devices, and system settings
- **Secure Authentication**: JWT-based authentication with session management
- **Modern UI**: Clean, responsive interface with real-time updates

### 🔐 Security Features
- Password hashing with bcrypt
- JWT token authentication
- Rate limiting on API endpoints
- SQL injection protection
- Session management
- Admin role-based access control

### 📱 WhatsApp Integration
- Multiple WhatsApp accounts per user
- QR code generation for device linking
- Real-time connection status
- Message sending capabilities
- Automatic message filtering
- Connection monitoring and auto-restart

## Quick Start

### Prerequisites
- Node.js 18+ 
- npm or yarn
- Modern web browser

### Installation

1. **Clone or download the project**
   ```bash
   git clone <repository-url>
   cd whatsapp-bot
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Run setup script**
   ```bash
   npm run setup
   ```

4. **Configure environment**
   Edit the `.env` file with your settings:
   ```env
   PORT=3000
   JWT_SECRET=your-super-secret-jwt-key
   ADMIN_EMAIL=admin@example.com
   ADMIN_PASSWORD=admin123
   ```

5. **Start the server**
   ```bash
   npm start
   ```

6. **Access the application**
   Open http://localhost:3000 in your browser

### Default Admin Account
- **Email**: admin@example.com
- **Password**: admin123

⚠️ **Important**: Change the admin password immediately after first login!

## Usage Guide

### For Users

1. **Register an Account**
   - Click "Sign up here" on the login page
   - Fill in your details and create an account

2. **Add a WhatsApp Device**
   - Navigate to "WhatsApp Devices"
   - Click "Add Device" and give it a name
   - Scan the QR code with your phone (WhatsApp → Linked Devices → Link a Device)

3. **Configure Blocked Words**
   - Go to "Blocked Words" section
   - Add words or phrases you want to filter
   - The bot will automatically block messages containing these words

4. **Send Messages**
   - Use the "Send Message" section to send messages through connected devices
   - Select a device and enter recipient phone number

### For Administrators

1. **User Management**
   - Access the admin panel from the user menu
   - View all registered users
   - Reset user passwords
   - Activate/deactivate accounts

2. **Device Monitoring**
   - Monitor all connected WhatsApp devices
   - View connection status and activity
   - Force disconnect problematic devices

3. **System Analytics**
   - View message statistics
   - Monitor blocked messages
   - Track user activity

## API Documentation

### Authentication Endpoints

#### POST /api/auth/register
Register a new user account.

```json
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "password123"
}
```

#### POST /api/auth/login
Login with email and password.

```json
{
  "email": "john@example.com",
  "password": "password123"
}
```

#### GET /api/auth/profile
Get current user profile (requires authentication).

#### POST /api/auth/logout
Logout and invalidate session.

### WhatsApp Device Management

#### POST /api/whatsapp/create-device
Create a new WhatsApp device.

```json
{
  "deviceName": "My Phone"
}
```

#### GET /api/whatsapp/devices
Get all user's WhatsApp devices.

#### GET /api/whatsapp/qr-code/:sessionId
Get QR code for device linking.

#### POST /api/whatsapp/send-message
Send a message through connected device.

```json
{
  "sessionId": "device-session-id",
  "to": "1234567890",
  "message": "Hello, World!"
}
```

### Blocked Words Management

#### GET /api/blocked-words
Get user's blocked words list.

#### POST /api/blocked-words
Add a new blocked word.

```json
{
  "word": "spam"
}
```

#### DELETE /api/blocked-words/:wordId
Remove a blocked word.

### Admin Endpoints (Admin only)

#### GET /api/admin/users
Get all users in the system.

#### PUT /api/admin/users/:userId
Update user information.

#### POST /api/admin/reset-password/:userId
Reset a user's password.

## Architecture

### Backend Components

- **Express.js**: Web server and API framework
- **Socket.IO**: Real-time communication
- **SQLite**: Database for user data and configuration
- **WhatsApp Web.js**: WhatsApp integration
- **JWT**: Authentication tokens
- **bcrypt**: Password hashing

### Frontend Components

- **Vanilla JavaScript**: No framework dependencies
- **Socket.IO Client**: Real-time updates
- **Modern CSS**: Responsive design with CSS Grid/Flexbox
- **Font Awesome**: Icons
- **Google Fonts**: Typography

### Database Schema

The application uses SQLite with the following main tables:

- **users**: User accounts and authentication
- **whatsapp_devices**: WhatsApp device sessions
- **blocked_words**: User-specific word filters
- **message_logs**: Message activity logging
- **user_sessions**: JWT session management
- **admin_logs**: Admin activity tracking

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 3000 |
| `NODE_ENV` | Environment mode | development |
| `JWT_SECRET` | JWT signing secret | (required) |
| `DB_PATH` | Database file path | ./database.sqlite |
| `SESSION_DURATION` | JWT token duration | 24h |
| `ADMIN_EMAIL` | Default admin email | admin@example.com |
| `ADMIN_PASSWORD` | Default admin password | admin123 |
| `WHATSAPP_SESSION_PATH` | WhatsApp sessions directory | ./sessions |

### Security Considerations

1. **Change Default Credentials**: Always change the default admin password
2. **Use Strong JWT Secret**: Generate a strong, random JWT secret
3. **HTTPS in Production**: Use HTTPS in production environments
4. **Regular Backups**: Backup your database regularly
5. **Update Dependencies**: Keep dependencies updated for security patches

## Troubleshooting

### Common Issues

#### WhatsApp Connection Problems
- Ensure your phone has internet connection
- Check if WhatsApp Web is working in your browser
- Try restarting the device from the dashboard
- Clear browser cache and try again

#### QR Code Not Loading
- Check server logs for errors
- Ensure puppeteer can run (may need additional dependencies on Linux)
- Try restarting the server

#### Authentication Issues
- Check JWT secret is set correctly
- Clear browser localStorage and try again
- Check server logs for authentication errors

#### Database Errors
- Ensure the application has write permissions to the database directory
- Check database file isn't corrupted
- Run the setup script again if needed

### Logs and Debugging

The application logs important events to the console. For production, consider using a logging library like Winston to write logs to files.

## Development

### Running in Development Mode

```bash
npm run dev
```

This uses nodemon to automatically restart the server on file changes.

### Project Structure

```
whatsapp-bot/
├── public/                 # Frontend files
│   ├── index.html         # Main HTML file
│   ├── styles.css         # CSS styles
│   └── app.js            # Frontend JavaScript
├── sessions/              # WhatsApp session data
├── auth.js               # Authentication service
├── database.js           # Database operations
├── whatsapp-service.js   # WhatsApp integration
├── server.js             # Main server file
├── setup.js              # Setup script
├── schema.sql            # Database schema
├── package.json          # Dependencies
└── README.md             # This file
```

### Adding New Features

1. **Backend**: Add new routes in `server.js` or create separate route files
2. **Database**: Update `schema.sql` and add methods to `database.js`
3. **Frontend**: Update `app.js` and add UI elements to `index.html`
4. **Styling**: Add styles to `styles.css`

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License. See the LICENSE file for details.

## Support

For support and questions:

1. Check the troubleshooting section
2. Review the server logs
3. Check existing issues on GitHub
4. Create a new issue with detailed information

## Disclaimer

This software is for educational and legitimate business use only. Users are responsible for complying with WhatsApp's Terms of Service and all applicable laws and regulations. The developers are not responsible for any misuse of this software.

---

**Made with ❤️ for the open source community**
