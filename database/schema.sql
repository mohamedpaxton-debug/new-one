-- =============================================
-- MODERN CLINIC MANAGEMENT SYSTEM - DATABASE SCHEMA
-- Version: 2.0.0
-- Date: December 2024
-- =============================================
-- IMPORTANT: Doctors table completely removed as per requirements
-- All booking tables are open and accessible to all users
-- =============================================

-- Drop existing tables if they exist
DROP TABLE IF EXISTS activity_logs CASCADE;
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS user_permissions CASCADE;
DROP TABLE IF EXISTS role_permissions CASCADE;
DROP TABLE IF EXISTS permissions CASCADE;
DROP TABLE IF EXISTS booking_analytics CASCADE;
DROP TABLE IF EXISTS bookings CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS roles CASCADE;
DROP TABLE IF EXISTS sessions CASCADE;

-- Drop old doctors table if it exists
DROP TABLE IF EXISTS doctors CASCADE;
DROP TABLE IF EXISTS doctor_schedules CASCADE;
DROP TABLE IF EXISTS doctor_appointments CASCADE;

-- =============================================
-- CORE TABLES
-- =============================================

-- Roles table
CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    is_system BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Permissions table
CREATE TABLE permissions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    display_name VARCHAR(150) NOT NULL,
    description TEXT,
    module VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Role permissions mapping
CREATE TABLE role_permissions (
    id SERIAL PRIMARY KEY,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(role_id, permission_id)
);

-- Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    phone VARCHAR(20),
    role_id INTEGER REFERENCES roles(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT true,
    is_verified BOOLEAN DEFAULT false,
    last_login TIMESTAMP,
    failed_login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP,
    avatar_url TEXT,
    timezone VARCHAR(50) DEFAULT 'UTC',
    language VARCHAR(10) DEFAULT 'en',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User-specific permissions (override role permissions)
CREATE TABLE user_permissions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    is_granted BOOLEAN DEFAULT true,
    granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    granted_by INTEGER REFERENCES users(id),
    UNIQUE(user_id, permission_id)
);

-- Sessions table for JWT token management
CREATE TABLE sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) UNIQUE NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Activity logs table
CREATE TABLE activity_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50),
    entity_id INTEGER,
    description TEXT,
    ip_address VARCHAR(45),
    user_agent TEXT,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- BOOKING SYSTEM TABLES
-- =============================================

-- Main bookings table (simplified and optimized)
CREATE TABLE bookings (
    id SERIAL PRIMARY KEY,
    patient_name VARCHAR(200) NOT NULL,
    patient_phone VARCHAR(20),
    patient_email VARCHAR(255),
    booking_date DATE NOT NULL,
    booking_time TIME NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'attended', 'no_show', 'cancelled')),
    service_type VARCHAR(100),
    notes TEXT,
    reminder_sent BOOLEAN DEFAULT false,
    reminder_sent_at TIMESTAMP,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    attended_at TIMESTAMP,
    cancelled_at TIMESTAMP,
    cancellation_reason TEXT
);

-- Booking analytics table (for AI processing)
CREATE TABLE booking_analytics (
    id SERIAL PRIMARY KEY,
    booking_date DATE NOT NULL UNIQUE,
    total_bookings INTEGER DEFAULT 0,
    total_attended INTEGER DEFAULT 0,
    total_no_show INTEGER DEFAULT 0,
    total_cancelled INTEGER DEFAULT 0,
    attendance_rate DECIMAL(5,2),
    no_show_rate DECIMAL(5,2),
    trend_vs_yesterday DECIMAL(5,2),
    performance_score DECIMAL(5,2),
    ai_predictions JSONB,
    ai_recommendations JSONB,
    anomaly_detected BOOLEAN DEFAULT false,
    anomaly_description TEXT,
    pattern_data JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- NOTIFICATIONS SYSTEM
-- =============================================

-- Notifications table
CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    priority VARCHAR(20) DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    is_read BOOLEAN DEFAULT false,
    is_emailed BOOLEAN DEFAULT false,
    action_url TEXT,
    metadata JSONB,
    read_at TIMESTAMP,
    emailed_at TIMESTAMP,
    expires_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- INDEXES FOR OPTIMIZATION
-- =============================================

-- User indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_role_id ON users(role_id);
CREATE INDEX idx_users_is_active ON users(is_active);

-- Session indexes
CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_token_hash ON sessions(token_hash);
CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);

-- Booking indexes
CREATE INDEX idx_bookings_booking_date ON bookings(booking_date);
CREATE INDEX idx_bookings_status ON bookings(status);
CREATE INDEX idx_bookings_patient_phone ON bookings(patient_phone);
CREATE INDEX idx_bookings_created_by ON bookings(created_by);
CREATE INDEX idx_bookings_date_status ON bookings(booking_date, status);

-- Analytics indexes
CREATE INDEX idx_booking_analytics_date ON booking_analytics(booking_date);
CREATE INDEX idx_booking_analytics_anomaly ON booking_analytics(anomaly_detected);

-- Notification indexes
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_is_read ON notifications(is_read);
CREATE INDEX idx_notifications_created_at ON notifications(created_at);
CREATE INDEX idx_notifications_priority ON notifications(priority);

-- Activity log indexes
CREATE INDEX idx_activity_logs_user_id ON activity_logs(user_id);
CREATE INDEX idx_activity_logs_created_at ON activity_logs(created_at);
CREATE INDEX idx_activity_logs_action ON activity_logs(action);

-- Permission indexes
CREATE INDEX idx_role_permissions_role_id ON role_permissions(role_id);
CREATE INDEX idx_role_permissions_permission_id ON role_permissions(permission_id);
CREATE INDEX idx_user_permissions_user_id ON user_permissions(user_id);

-- =============================================
-- FUNCTIONS AND TRIGGERS
-- =============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_roles_updated_at BEFORE UPDATE ON roles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bookings_updated_at BEFORE UPDATE ON bookings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_booking_analytics_updated_at BEFORE UPDATE ON booking_analytics
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to calculate daily booking statistics
CREATE OR REPLACE FUNCTION calculate_daily_stats(target_date DATE)
RETURNS TABLE (
    total_bookings INTEGER,
    total_attended INTEGER,
    total_no_show INTEGER,
    attendance_rate DECIMAL,
    no_show_rate DECIMAL
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(*)::INTEGER as total_bookings,
        COUNT(*) FILTER (WHERE status = 'attended')::INTEGER as total_attended,
        COUNT(*) FILTER (WHERE status = 'no_show')::INTEGER as total_no_show,
        ROUND(
            (COUNT(*) FILTER (WHERE status = 'attended')::DECIMAL / 
            NULLIF(COUNT(*)::DECIMAL, 0)) * 100, 
            2
        ) as attendance_rate,
        ROUND(
            (COUNT(*) FILTER (WHERE status = 'no_show')::DECIMAL / 
            NULLIF(COUNT(*)::DECIMAL, 0)) * 100, 
            2
        ) as no_show_rate
    FROM bookings
    WHERE booking_date = target_date;
END;
$$ LANGUAGE plpgsql;

-- Function to auto-update analytics on booking changes
CREATE OR REPLACE FUNCTION update_booking_analytics()
RETURNS TRIGGER AS $$
DECLARE
    stats RECORD;
    yesterday_stats RECORD;
    trend DECIMAL;
BEGIN
    -- Calculate today's stats
    SELECT * INTO stats FROM calculate_daily_stats(NEW.booking_date);
    
    -- Get yesterday's stats for trend
    SELECT performance_score INTO yesterday_stats 
    FROM booking_analytics 
    WHERE booking_date = NEW.booking_date - INTERVAL '1 day';
    
    -- Calculate trend
    IF yesterday_stats.performance_score IS NOT NULL THEN
        trend := stats.attendance_rate - yesterday_stats.performance_score;
    ELSE
        trend := 0;
    END IF;
    
    -- Insert or update analytics
    INSERT INTO booking_analytics (
        booking_date,
        total_bookings,
        total_attended,
        total_no_show,
        attendance_rate,
        no_show_rate,
        trend_vs_yesterday,
        performance_score
    ) VALUES (
        NEW.booking_date,
        stats.total_bookings,
        stats.total_attended,
        stats.total_no_show,
        stats.attendance_rate,
        stats.no_show_rate,
        trend,
        stats.attendance_rate
    )
    ON CONFLICT (booking_date) 
    DO UPDATE SET
        total_bookings = EXCLUDED.total_bookings,
        total_attended = EXCLUDED.total_attended,
        total_no_show = EXCLUDED.total_no_show,
        attendance_rate = EXCLUDED.attendance_rate,
        no_show_rate = EXCLUDED.no_show_rate,
        trend_vs_yesterday = EXCLUDED.trend_vs_yesterday,
        performance_score = EXCLUDED.performance_score,
        updated_at = CURRENT_TIMESTAMP;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update analytics
CREATE TRIGGER trigger_update_booking_analytics
AFTER INSERT OR UPDATE ON bookings
FOR EACH ROW
EXECUTE FUNCTION update_booking_analytics();

-- Function to clean expired sessions
CREATE OR REPLACE FUNCTION clean_expired_sessions()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM sessions WHERE expires_at < CURRENT_TIMESTAMP;
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Function to check user permissions
CREATE OR REPLACE FUNCTION user_has_permission(p_user_id INTEGER, p_permission_name VARCHAR)
RETURNS BOOLEAN AS $$
DECLARE
    has_perm BOOLEAN;
BEGIN
    -- Check user-specific permission override first
    SELECT is_granted INTO has_perm
    FROM user_permissions up
    JOIN permissions p ON up.permission_id = p.id
    WHERE up.user_id = p_user_id AND p.name = p_permission_name;
    
    IF FOUND THEN
        RETURN has_perm;
    END IF;
    
    -- Check role-based permission
    SELECT EXISTS (
        SELECT 1
        FROM users u
        JOIN role_permissions rp ON u.role_id = rp.role_id
        JOIN permissions p ON rp.permission_id = p.id
        WHERE u.id = p_user_id AND p.name = p_permission_name
    ) INTO has_perm;
    
    RETURN COALESCE(has_perm, false);
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- VIEWS FOR COMMON QUERIES
-- =============================================

-- View for daily booking summary
CREATE OR REPLACE VIEW v_daily_booking_summary AS
SELECT 
    b.booking_date,
    COUNT(*) as total_bookings,
    COUNT(*) FILTER (WHERE b.status = 'attended') as total_attended,
    COUNT(*) FILTER (WHERE b.status = 'no_show') as total_no_show,
    COUNT(*) FILTER (WHERE b.status = 'cancelled') as total_cancelled,
    ROUND(
        (COUNT(*) FILTER (WHERE b.status = 'attended')::DECIMAL / 
        NULLIF(COUNT(*)::DECIMAL, 0)) * 100, 
        2
    ) as attendance_rate,
    ROUND(
        (COUNT(*) FILTER (WHERE b.status = 'no_show')::DECIMAL / 
        NULLIF(COUNT(*)::DECIMAL, 0)) * 100, 
        2
    ) as no_show_rate
FROM bookings b
GROUP BY b.booking_date
ORDER BY b.booking_date DESC;

-- View for user permissions
CREATE OR REPLACE VIEW v_user_permissions AS
SELECT 
    u.id as user_id,
    u.username,
    u.email,
    r.name as role_name,
    p.name as permission_name,
    p.display_name as permission_display_name,
    p.module,
    p.action,
    COALESCE(up.is_granted, true) as has_permission
FROM users u
LEFT JOIN roles r ON u.role_id = r.id
LEFT JOIN role_permissions rp ON r.id = rp.role_id
LEFT JOIN permissions p ON rp.permission_id = p.id
LEFT JOIN user_permissions up ON u.id = up.user_id AND p.id = up.permission_id;

-- View for recent activity
CREATE OR REPLACE VIEW v_recent_activity AS
SELECT 
    al.id,
    al.action,
    al.description,
    al.created_at,
    u.username,
    u.email,
    al.entity_type,
    al.entity_id
FROM activity_logs al
LEFT JOIN users u ON al.user_id = u.id
ORDER BY al.created_at DESC;

-- =============================================
-- COMMENTS FOR DOCUMENTATION
-- =============================================

COMMENT ON TABLE users IS 'Main users table with authentication and profile information';
COMMENT ON TABLE roles IS 'User roles for RBAC system';
COMMENT ON TABLE permissions IS 'Available system permissions';
COMMENT ON TABLE bookings IS 'Main booking table - open to all users, no doctor references';
COMMENT ON TABLE booking_analytics IS 'Daily analytics with AI predictions and recommendations';
COMMENT ON TABLE notifications IS 'User notifications with email and in-app delivery';
COMMENT ON TABLE activity_logs IS 'Audit trail of all user actions';

COMMENT ON COLUMN bookings.status IS 'Booking status: pending, confirmed, attended, no_show, cancelled';
COMMENT ON COLUMN booking_analytics.ai_predictions IS 'JSON data with AI forecasting results';
COMMENT ON COLUMN booking_analytics.performance_score IS 'Daily performance score (0-100 based on attendance rate)';

-- =============================================
-- END OF SCHEMA
-- =============================================
