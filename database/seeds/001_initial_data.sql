-- =============================================
-- INITIAL SEED DATA
-- Modern Clinic Management System v2.0
-- =============================================

-- =============================================
-- 1. ROLES
-- =============================================

INSERT INTO roles (name, display_name, description, is_system) VALUES
('super_admin', 'Super Administrator', 'Full system access with all permissions', true),
('admin', 'Administrator', 'Administrative access to manage users and system', true),
('manager', 'Manager', 'Manage bookings, view reports, manage staff', true),
('staff', 'Staff Member', 'Handle bookings and day-to-day operations', true),
('viewer', 'Viewer', 'Read-only access to dashboards and reports', true);

-- =============================================
-- 2. PERMISSIONS
-- =============================================

INSERT INTO permissions (name, display_name, description, module, action) VALUES
-- User management
('users.view', 'View Users', 'View list of users', 'users', 'view'),
('users.create', 'Create Users', 'Create new users', 'users', 'create'),
('users.edit', 'Edit Users', 'Edit existing users', 'users', 'edit'),
('users.delete', 'Delete Users', 'Delete users', 'users', 'delete'),
('users.manage_permissions', 'Manage User Permissions', 'Assign and modify user permissions', 'users', 'manage_permissions'),

-- Role management
('roles.view', 'View Roles', 'View list of roles', 'roles', 'view'),
('roles.create', 'Create Roles', 'Create new roles', 'roles', 'create'),
('roles.edit', 'Edit Roles', 'Edit existing roles', 'roles', 'edit'),
('roles.delete', 'Delete Roles', 'Delete roles', 'roles', 'delete'),
('roles.manage_permissions', 'Manage Role Permissions', 'Assign permissions to roles', 'roles', 'manage_permissions'),

-- Booking management
('bookings.view', 'View Bookings', 'View all bookings', 'bookings', 'view'),
('bookings.view_own', 'View Own Bookings', 'View own created bookings', 'bookings', 'view_own'),
('bookings.create', 'Create Bookings', 'Create new bookings', 'bookings', 'create'),
('bookings.edit', 'Edit Bookings', 'Edit existing bookings', 'bookings', 'edit'),
('bookings.delete', 'Delete Bookings', 'Delete bookings', 'bookings', 'delete'),
('bookings.mark_attended', 'Mark Attended', 'Mark bookings as attended', 'bookings', 'mark_attended'),
('bookings.mark_no_show', 'Mark No Show', 'Mark bookings as no-show', 'bookings', 'mark_no_show'),
('bookings.cancel', 'Cancel Bookings', 'Cancel bookings', 'bookings', 'cancel'),

-- Dashboard & Reports
('dashboard.view', 'View Dashboard', 'Access main dashboard', 'dashboard', 'view'),
('dashboard.view_statistics', 'View Statistics', 'View detailed statistics', 'dashboard', 'view_statistics'),
('reports.view', 'View Reports', 'Access reports', 'reports', 'view'),
('reports.export', 'Export Reports', 'Export reports to PDF/Excel', 'reports', 'export'),
('reports.daily', 'Daily Reports', 'Access daily reports', 'reports', 'daily'),
('reports.weekly', 'Weekly Reports', 'Access weekly reports', 'reports', 'weekly'),
('reports.monthly', 'Monthly Reports', 'Access monthly reports', 'reports', 'monthly'),

-- Analytics & AI
('analytics.view', 'View Analytics', 'Access analytics dashboard', 'analytics', 'view'),
('analytics.predictions', 'View Predictions', 'Access AI predictions', 'analytics', 'predictions'),
('analytics.patterns', 'View Patterns', 'View pattern analysis', 'analytics', 'patterns'),
('analytics.recommendations', 'View Recommendations', 'View AI recommendations', 'analytics', 'recommendations'),

-- Notifications
('notifications.view', 'View Notifications', 'View own notifications', 'notifications', 'view'),
('notifications.manage', 'Manage Notifications', 'Manage system notifications', 'notifications', 'manage'),
('notifications.send', 'Send Notifications', 'Send notifications to users', 'notifications', 'send'),

-- System settings
('settings.view', 'View Settings', 'View system settings', 'settings', 'view'),
('settings.edit', 'Edit Settings', 'Modify system settings', 'settings', 'edit'),
('settings.system', 'System Settings', 'Access system-level settings', 'settings', 'system'),

-- Activity logs
('logs.view', 'View Activity Logs', 'View system activity logs', 'logs', 'view'),
('logs.export', 'Export Activity Logs', 'Export activity logs', 'logs', 'export');

-- =============================================
-- 3. ROLE PERMISSIONS MAPPING
-- =============================================

-- Super Admin: ALL permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'super_admin';

-- Admin: Most permissions except system-level
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'admin'
AND p.name NOT IN ('settings.system', 'roles.delete');

-- Manager: Booking management, reports, analytics
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'manager'
AND p.name IN (
    'bookings.view', 'bookings.create', 'bookings.edit', 'bookings.mark_attended', 
    'bookings.mark_no_show', 'bookings.cancel',
    'dashboard.view', 'dashboard.view_statistics',
    'reports.view', 'reports.export', 'reports.daily', 'reports.weekly', 'reports.monthly',
    'analytics.view', 'analytics.predictions', 'analytics.patterns', 'analytics.recommendations',
    'notifications.view', 'notifications.send',
    'users.view', 'logs.view'
);

-- Staff: Day-to-day booking operations
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'staff'
AND p.name IN (
    'bookings.view', 'bookings.create', 'bookings.edit', 
    'bookings.mark_attended', 'bookings.mark_no_show',
    'dashboard.view',
    'notifications.view'
);

-- Viewer: Read-only access
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'viewer'
AND p.name IN (
    'bookings.view', 'dashboard.view', 'reports.view',
    'analytics.view', 'notifications.view'
);

-- =============================================
-- 4. DEFAULT USERS
-- =============================================
-- Password: Admin@123 (hashed with bcrypt, cost=10)
-- Note: In production, these should be changed immediately

INSERT INTO users (username, email, password_hash, first_name, last_name, phone, role_id, is_active, is_verified) VALUES
(
    'admin',
    'admin@clinic.com',
    '$2b$10$rZ5z3KxH9pF.EXVV8JqZLOxXl5J9wYp5yX2YGBU3K.RqvK4GE/jPm',
    'System',
    'Administrator',
    '+1234567890',
    (SELECT id FROM roles WHERE name = 'super_admin'),
    true,
    true
),
(
    'manager',
    'manager@clinic.com',
    '$2b$10$rZ5z3KxH9pF.EXVV8JqZLOxXl5J9wYp5yX2YGBU3K.RqvK4GE/jPm',
    'John',
    'Manager',
    '+1234567891',
    (SELECT id FROM roles WHERE name = 'manager'),
    true,
    true
),
(
    'staff1',
    'staff@clinic.com',
    '$2b$10$rZ5z3KxH9pF.EXVV8JqZLOxXl5J9wYp5yX2YGBU3K.RqvK4GE/jPm',
    'Jane',
    'Staff',
    '+1234567892',
    (SELECT id FROM roles WHERE name = 'staff'),
    true,
    true
),
(
    'viewer',
    'viewer@clinic.com',
    '$2b$10$rZ5z3KxH9pF.EXVV8JqZLOxXl5J9wYp5yX2YGBU3K.RqvK4GE/jPm',
    'Bob',
    'Viewer',
    '+1234567893',
    (SELECT id FROM roles WHERE name = 'viewer'),
    true,
    true
);

-- =============================================
-- 5. SAMPLE BOOKINGS (for testing and demo)
-- =============================================

INSERT INTO bookings (patient_name, patient_phone, patient_email, booking_date, booking_time, status, service_type, notes, created_by) VALUES
-- Today's bookings
('Alice Johnson', '+1234567801', 'alice@example.com', CURRENT_DATE, '09:00:00', 'attended', 'General Checkup', 'Regular checkup', (SELECT id FROM users WHERE username = 'staff1')),
('Bob Smith', '+1234567802', 'bob@example.com', CURRENT_DATE, '10:00:00', 'attended', 'Consultation', 'Follow-up visit', (SELECT id FROM users WHERE username = 'staff1')),
('Charlie Brown', '+1234567803', 'charlie@example.com', CURRENT_DATE, '11:00:00', 'no_show', 'Vaccination', 'No show', (SELECT id FROM users WHERE username = 'staff1')),
('Diana Prince', '+1234567804', 'diana@example.com', CURRENT_DATE, '14:00:00', 'attended', 'General Checkup', 'New patient', (SELECT id FROM users WHERE username = 'staff1')),
('Eve Adams', '+1234567805', 'eve@example.com', CURRENT_DATE, '15:00:00', 'confirmed', 'Consultation', 'Confirmed appointment', (SELECT id FROM users WHERE username = 'staff1')),

-- Yesterday's bookings
('Frank Miller', '+1234567806', 'frank@example.com', CURRENT_DATE - INTERVAL '1 day', '09:00:00', 'attended', 'General Checkup', 'Completed', (SELECT id FROM users WHERE username = 'staff1')),
('Grace Lee', '+1234567807', 'grace@example.com', CURRENT_DATE - INTERVAL '1 day', '10:00:00', 'attended', 'Vaccination', 'Completed', (SELECT id FROM users WHERE username = 'staff1')),
('Henry Wilson', '+1234567808', 'henry@example.com', CURRENT_DATE - INTERVAL '1 day', '11:00:00', 'attended', 'Consultation', 'Completed', (SELECT id FROM users WHERE username = 'staff1')),
('Iris Taylor', '+1234567809', 'iris@example.com', CURRENT_DATE - INTERVAL '1 day', '14:00:00', 'no_show', 'General Checkup', 'Did not attend', (SELECT id FROM users WHERE username = 'staff1')),

-- Last week's bookings
('Jack Davis', '+1234567810', 'jack@example.com', CURRENT_DATE - INTERVAL '7 days', '09:00:00', 'attended', 'Consultation', 'Completed', (SELECT id FROM users WHERE username = 'staff1')),
('Kate Moore', '+1234567811', 'kate@example.com', CURRENT_DATE - INTERVAL '7 days', '10:00:00', 'attended', 'General Checkup', 'Completed', (SELECT id FROM users WHERE username = 'staff1')),
('Leo Martinez', '+1234567812', 'leo@example.com', CURRENT_DATE - INTERVAL '7 days', '11:00:00', 'no_show', 'Vaccination', 'No show', (SELECT id FROM users WHERE username = 'staff1')),
('Maria Garcia', '+1234567813', 'maria@example.com', CURRENT_DATE - INTERVAL '7 days', '14:00:00', 'attended', 'Consultation', 'Completed', (SELECT id FROM users WHERE username = 'staff1')),
('Nathan Clark', '+1234567814', 'nathan@example.com', CURRENT_DATE - INTERVAL '7 days', '15:00:00', 'attended', 'General Checkup', 'Completed', (SELECT id FROM users WHERE username = 'staff1')),
('Olivia White', '+1234567815', 'olivia@example.com', CURRENT_DATE - INTERVAL '7 days', '16:00:00', 'attended', 'Vaccination', 'Completed', (SELECT id FROM users WHERE username = 'staff1')),

-- Tomorrow's bookings (future)
('Paul Anderson', '+1234567816', 'paul@example.com', CURRENT_DATE + INTERVAL '1 day', '09:00:00', 'confirmed', 'General Checkup', 'Upcoming appointment', (SELECT id FROM users WHERE username = 'staff1')),
('Quinn Roberts', '+1234567817', 'quinn@example.com', CURRENT_DATE + INTERVAL '1 day', '10:00:00', 'confirmed', 'Consultation', 'Upcoming appointment', (SELECT id FROM users WHERE username = 'staff1')),
('Rachel Green', '+1234567818', 'rachel@example.com', CURRENT_DATE + INTERVAL '1 day', '11:00:00', 'pending', 'Vaccination', 'Needs confirmation', (SELECT id FROM users WHERE username = 'staff1'));

-- =============================================
-- 6. SAMPLE NOTIFICATIONS
-- =============================================

INSERT INTO notifications (user_id, type, title, message, priority, metadata) VALUES
(
    (SELECT id FROM users WHERE username = 'admin'),
    'system',
    'Welcome to Clinic Management System',
    'Your account has been created successfully. Please change your password.',
    'high',
    '{"action": "change_password"}'
),
(
    (SELECT id FROM users WHERE username = 'manager'),
    'booking',
    'High No-Show Rate Alert',
    'No-show rate for today is above 15%. Please review booking confirmations.',
    'urgent',
    '{"date": "2024-12-04", "no_show_rate": 20}'
),
(
    (SELECT id FROM users WHERE username = 'staff1'),
    'reminder',
    'Daily Summary Available',
    'Your daily booking summary is ready to view.',
    'normal',
    '{"report_type": "daily", "date": "2024-12-04"}'
);

-- =============================================
-- 7. SAMPLE ACTIVITY LOGS
-- =============================================

INSERT INTO activity_logs (user_id, action, entity_type, entity_id, description, metadata) VALUES
(
    (SELECT id FROM users WHERE username = 'admin'),
    'user.login',
    'user',
    (SELECT id FROM users WHERE username = 'admin'),
    'User logged in successfully',
    '{"ip": "127.0.0.1", "success": true}'
),
(
    (SELECT id FROM users WHERE username = 'staff1'),
    'booking.create',
    'booking',
    1,
    'Created new booking for Alice Johnson',
    '{"patient_name": "Alice Johnson", "booking_date": "2024-12-04"}'
),
(
    (SELECT id FROM users WHERE username = 'manager'),
    'report.export',
    'report',
    NULL,
    'Exported daily report',
    '{"report_type": "daily", "format": "pdf"}'
);

-- =============================================
-- 8. INITIAL ANALYTICS DATA
-- =============================================
-- This will be automatically populated by the trigger
-- but we can add some historical data for demo

INSERT INTO booking_analytics (
    booking_date,
    total_bookings,
    total_attended,
    total_no_show,
    attendance_rate,
    no_show_rate,
    performance_score,
    ai_predictions,
    ai_recommendations
) VALUES
(
    CURRENT_DATE - INTERVAL '30 days',
    20,
    18,
    2,
    90.00,
    10.00,
    90.00,
    '{"next_day_bookings": 22, "expected_attendance": 19, "confidence": 0.85}',
    '{"recommendations": ["Good performance maintained", "Continue current processes"]}'
),
(
    CURRENT_DATE - INTERVAL '29 days',
    22,
    19,
    3,
    86.36,
    13.64,
    86.36,
    '{"next_day_bookings": 21, "expected_attendance": 18, "confidence": 0.82}',
    '{"recommendations": ["Slight increase in no-shows", "Consider reminder system"]}'
);

-- =============================================
-- VERIFICATION QUERIES
-- =============================================

-- Show roles and their permission counts
SELECT 
    r.name as role,
    r.display_name,
    COUNT(rp.permission_id) as permission_count
FROM roles r
LEFT JOIN role_permissions rp ON r.id = rp.role_id
GROUP BY r.id, r.name, r.display_name
ORDER BY permission_count DESC;

-- Show users and their roles
SELECT 
    u.username,
    u.email,
    r.display_name as role,
    u.is_active
FROM users u
LEFT JOIN roles r ON u.role_id = r.id
ORDER BY r.name;

-- Show booking statistics
SELECT 
    booking_date,
    COUNT(*) as total,
    COUNT(*) FILTER (WHERE status = 'attended') as attended,
    COUNT(*) FILTER (WHERE status = 'no_show') as no_show
FROM bookings
GROUP BY booking_date
ORDER BY booking_date DESC
LIMIT 5;

-- =============================================
-- END OF SEED DATA
-- =============================================
