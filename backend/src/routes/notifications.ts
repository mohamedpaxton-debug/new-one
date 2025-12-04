import express from 'express';
import {
  getUserNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  createNotification,
  broadcastNotification,
  getPreferences,
  updatePreferences,
} from '../controllers/notificationController';
import { authenticate, authorize } from '../middleware/auth';

const router = express.Router();

router.use(authenticate);

// User notifications
router.get('/', getUserNotifications);
router.get('/unread-count', getUnreadCount);
router.patch('/:id/read', markAsRead);
router.post('/mark-all-read', markAllAsRead);
router.delete('/:id', deleteNotification);

// Preferences
router.get('/preferences', getPreferences);
router.patch('/preferences', updatePreferences);

// Admin only
router.post('/', authorize('notifications.manage'), createNotification);
router.post('/broadcast', authorize('notifications.manage'), broadcastNotification);

export default router;
