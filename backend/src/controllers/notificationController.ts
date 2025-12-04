import { Request, Response } from 'express';
import { query } from '../config/database';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { io } from '../server';

/**
 * Get user notifications
 */
export const getUserNotifications = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Unauthorized', 401);
  }
  
  const { page = 1, limit = 20, unreadOnly = false } = req.query;
  const offset = (Number(page) - 1) * Number(limit);
  
  let whereClause = 'user_id = $1';
  const params: any[] = [req.user.userId];
  let paramCount = 2;
  
  if (unreadOnly === 'true' || unreadOnly === true) {
    whereClause += ' AND is_read = false';
  }
  
  // Get total count
  const countResult = await query(
    `SELECT COUNT(*) as total FROM notifications WHERE ${whereClause}`,
    params
  );
  
  const total = parseInt(countResult.rows[0].total);
  
  // Get notifications
  params.push(limit, offset);
  const result = await query(
    `SELECT * FROM notifications
     WHERE ${whereClause}
     ORDER BY created_at DESC
     LIMIT $${paramCount++} OFFSET $${paramCount++}`,
    params
  );
  
  res.json({
    success: true,
    data: {
      notifications: result.rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    },
  });
});

/**
 * Get unread count
 */
export const getUnreadCount = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Unauthorized', 401);
  }
  
  const result = await query(
    'SELECT COUNT(*) as count FROM notifications WHERE user_id = $1 AND is_read = false',
    [req.user.userId]
  );
  
  res.json({
    success: true,
    data: {
      unreadCount: parseInt(result.rows[0].count),
    },
  });
});

/**
 * Mark notification as read
 */
export const markAsRead = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Unauthorized', 401);
  }
  
  const { id } = req.params;
  
  await query(
    `UPDATE notifications
     SET is_read = true, read_at = CURRENT_TIMESTAMP
     WHERE id = $1 AND user_id = $2`,
    [id, req.user.userId]
  );
  
  res.json({
    success: true,
    message: 'Notification marked as read',
  });
});

/**
 * Mark all as read
 */
export const markAllAsRead = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Unauthorized', 401);
  }
  
  await query(
    `UPDATE notifications
     SET is_read = true, read_at = CURRENT_TIMESTAMP
     WHERE user_id = $1 AND is_read = false`,
    [req.user.userId]
  );
  
  res.json({
    success: true,
    message: 'All notifications marked as read',
  });
});

/**
 * Delete notification
 */
export const deleteNotification = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Unauthorized', 401);
  }
  
  const { id } = req.params;
  
  await query(
    'DELETE FROM notifications WHERE id = $1 AND user_id = $2',
    [id, req.user.userId]
  );
  
  res.json({
    success: true,
    message: 'Notification deleted',
  });
});

/**
 * Create notification (Admin only)
 */
export const createNotification = asyncHandler(async (req: Request, res: Response) => {
  const { userId, type, title, message, priority, category, data } = req.body;
  
  const result = await query(
    `INSERT INTO notifications (user_id, type, title, message, priority, category, data)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [userId, type, title, message, priority || 'normal', category || 'system', data ? JSON.stringify(data) : null]
  );
  
  const notification = result.rows[0];
  
  // Emit real-time notification
  io.to(`user:${userId}`).emit('notification:new', notification);
  
  res.status(201).json({
    success: true,
    message: 'Notification created',
    data: {
      notification,
    },
  });
});

/**
 * Broadcast notification to all users (Admin only)
 */
export const broadcastNotification = asyncHandler(async (req: Request, res: Response) => {
  const { type, title, message, priority, category } = req.body;
  
  // Get all active users
  const users = await query('SELECT id FROM users WHERE is_active = true');
  
  const notifications = [];
  
  for (const user of users.rows) {
    const result = await query(
      `INSERT INTO notifications (user_id, type, title, message, priority, category)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [user.id, type, title, message, priority || 'normal', category || 'system']
    );
    
    notifications.push(result.rows[0]);
    
    // Emit real-time notification
    io.to(`user:${user.id}`).emit('notification:new', result.rows[0]);
  }
  
  res.status(201).json({
    success: true,
    message: `Notification sent to ${users.rows.length} users`,
    data: {
      count: users.rows.length,
    },
  });
});

/**
 * Get notification preferences
 */
export const getPreferences = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Unauthorized', 401);
  }
  
  const result = await query(
    'SELECT * FROM notification_preferences WHERE user_id = $1',
    [req.user.userId]
  );
  
  if (result.rows.length === 0) {
    // Create default preferences
    const created = await query(
      `INSERT INTO notification_preferences (user_id)
       VALUES ($1)
       RETURNING *`,
      [req.user.userId]
    );
    
    return res.json({
      success: true,
      data: {
        preferences: created.rows[0],
      },
    });
  }
  
  res.json({
    success: true,
    data: {
      preferences: result.rows[0],
    },
  });
});

/**
 * Update notification preferences
 */
export const updatePreferences = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Unauthorized', 401);
  }
  
  const { emailEnabled, inAppEnabled, pushEnabled, preferences } = req.body;
  
  const result = await query(
    `UPDATE notification_preferences
     SET email_enabled = COALESCE($1, email_enabled),
         in_app_enabled = COALESCE($2, in_app_enabled),
         push_enabled = COALESCE($3, push_enabled),
         preferences = COALESCE($4, preferences),
         updated_at = CURRENT_TIMESTAMP
     WHERE user_id = $5
     RETURNING *`,
    [emailEnabled, inAppEnabled, pushEnabled, preferences ? JSON.stringify(preferences) : null, req.user.userId]
  );
  
  res.json({
    success: true,
    message: 'Preferences updated',
    data: {
      preferences: result.rows[0],
    },
  });
});
