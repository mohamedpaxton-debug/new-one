import express from 'express';
import {
  getDailyStats,
  getTodayStats,
  getDashboardOverview,
  getWeeklyTrend,
  getMonthlyTrend,
  recalculateStats,
  getPerformanceSummary,
} from '../controllers/dashboardController';
import { authenticate, authorize } from '../middleware/auth';

const router = express.Router();

// All dashboard routes require authentication
router.use(authenticate);

// Get dashboard overview
router.get('/overview', getDashboardOverview);

// Get daily statistics
router.get('/daily-stats', getDailyStats);

// Get today's statistics
router.get('/today', getTodayStats);

// Get weekly trend
router.get('/weekly-trend', getWeeklyTrend);

// Get monthly trend
router.get('/monthly-trend', getMonthlyTrend);

// Get performance summary
router.get('/performance', getPerformanceSummary);

// Recalculate statistics (Manager and above)
router.post('/recalculate', authorize('statistics.view'), recalculateStats);

export default router;
