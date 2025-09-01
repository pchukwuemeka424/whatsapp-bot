-- WhatsApp Bot Manager Database Schema

CREATE DATABASE IF NOT EXISTS whatsapp_bot_manager;
USE whatsapp_bot_manager;

-- Users table for registration and authentication
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- WhatsApp devices/sessions table
CREATE TABLE whatsapp_devices (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    device_name VARCHAR(100) NOT NULL,
    session_id VARCHAR(100) UNIQUE NOT NULL,
    phone_number VARCHAR(20),
    qr_code TEXT,
    status ENUM('pending', 'connected', 'disconnected', 'error') DEFAULT 'pending',
    last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Blocklist for each user's device
CREATE TABLE blocklists (
    id INT AUTO_INCREMENT PRIMARY KEY,
    device_id INT NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    contact_name VARCHAR(100),
    reason VARCHAR(255),
    blocked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (device_id) REFERENCES whatsapp_devices(id) ON DELETE CASCADE,
    UNIQUE KEY unique_device_phone (device_id, phone_number)
);

-- Message logs for admin monitoring
CREATE TABLE message_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    device_id INT NOT NULL,
    from_number VARCHAR(20) NOT NULL,
    to_number VARCHAR(20) NOT NULL,
    message_type ENUM('text', 'image', 'document', 'audio', 'video') DEFAULT 'text',
    message_content TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (device_id) REFERENCES whatsapp_devices(id) ON DELETE CASCADE
);

-- Admin users table (separate from regular users)
CREATE TABLE admin_users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role ENUM('super_admin', 'admin') DEFAULT 'admin',
    last_login TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Blocked words for message filtering
CREATE TABLE blocked_words (
    id INT AUTO_INCREMENT PRIMARY KEY,
    device_id INT NOT NULL,
    word VARCHAR(255) NOT NULL,
    is_exact_match BOOLEAN DEFAULT FALSE,
    is_case_sensitive BOOLEAN DEFAULT FALSE,
    action ENUM('block', 'warn', 'replace') DEFAULT 'block',
    replacement_text VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (device_id) REFERENCES whatsapp_devices(id) ON DELETE CASCADE,
    INDEX idx_blocked_words_device_id (device_id),
    INDEX idx_blocked_words_word (word)
);

-- Warning notifications for blocked word violations
CREATE TABLE blocked_word_warnings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    device_id INT NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    blocked_word_id INT NOT NULL,
    violation_word VARCHAR(255) NOT NULL,
    action_taken ENUM('block', 'warn', 'replace') NOT NULL,
    original_message TEXT,
    processed_message TEXT,
    warning_sent BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (device_id) REFERENCES whatsapp_devices(id) ON DELETE CASCADE,
    FOREIGN KEY (blocked_word_id) REFERENCES blocked_words(id) ON DELETE CASCADE,
    INDEX idx_warnings_device_id (device_id),
    INDEX idx_warnings_phone (phone_number),
    INDEX idx_warnings_created (created_at)
);

-- System settings
CREATE TABLE system_settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT,
    description VARCHAR(255),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert default admin user (password: admin123)
INSERT INTO admin_users (username, password_hash, full_name, role) 
VALUES ('admin', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'System Administrator', 'super_admin');

-- Insert default system settings
INSERT INTO system_settings (setting_key, setting_value, description) VALUES
('max_devices_per_user', '3', 'Maximum number of devices a user can link'),
('session_timeout', '3600', 'Session timeout in seconds'),
('enable_message_logging', 'true', 'Enable message logging for admin monitoring');

-- Create indexes for better performance
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_devices_user_id ON whatsapp_devices(user_id);
CREATE INDEX idx_devices_session_id ON whatsapp_devices(session_id);
CREATE INDEX idx_devices_status ON whatsapp_devices(status);
CREATE INDEX idx_blocklist_device_id ON blocklists(device_id);
CREATE INDEX idx_blocklist_phone ON blocklists(phone_number);
CREATE INDEX idx_message_logs_device_id ON message_logs(device_id);
CREATE INDEX idx_message_logs_timestamp ON message_logs(timestamp);
