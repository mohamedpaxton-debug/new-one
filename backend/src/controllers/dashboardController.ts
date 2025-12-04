import { Request, Response } from 'express';
import { query } from '../config/database';
import { asyncHandler } from '../middleware/errorHandler';
import { io } from '../server';

/**
 * Get daily booking statistics (MAIN TABLE)
 */
export const getDailyStats = asyncHandler(async (req: Request, res: Response) => {
  const { startDate, endDate, limit = 30 } = req.query;
  
  let whereClause = '';
  const params: any[] = [];
  let paramCount = 1;
  
  if (startDate && endDate) {
    params.push(startDate, endDate);
    whereClause = `WHERE stat_date BETWEEN $${paramCount++} AND $${paramCount++}`;
  } else if (startDate) {
    params.push(startDate);
    whereClause = `WHERE stat_date >= $${paramCount++}`;
  }
  
  params.push(limit);
  
  const result = await query(
    `SELECT 
       stat_date,
       total_bookings,
       attendance_count,
       no_show_count,
       cancelled_count,
       attendance_percentage,
       no_show_percentage,
       daily_performance_score,
       trend_vs_yesterday,
       CASE 
         WHEN daily_performance_score >= 90 THEN 'Excellent'
         WHEN daily_performance_score >= 75 THEN 'Good'
         WHEN daily_performance_score >= 60 THEN 'Fair'
         ELSE 'Needs Improvement'
       END as performance_rating,
       calculated_at,
       created_at,
       updated_at
     FROM daily_booking_stats
     ${whereClause}
     ORDER BY stat_date DESC
     LIMIT $${paramCount}`,
    params
  );
  
  res.json({
    success: true,
    data: {
      dailyStats: result.rows,
      count: result.rows.length,
    },
  });
});

/**
 * Get today's statistics
 */
export const getTodayStats = asyncHandler(async (req: Request, res: Response) => {
  const today = new Date().toISOString().split('T')[0];
  
  // Calculate today's stats if not already calculated
  await query('SELECT calculate_daily_stats($1)', [today]);
  
  const result = await query(
    `SELECT 
       stat_date,
       total_bookings,
       attendance_count,
       no_show_count,
       cancelled_count,
       attendance_percentage,
       no_show_percentage,
       daily_performance_score,
       trend_vs_yesterday,
       CASE 
         WHEN daily_performance_score >= 90 THEN 'Excellent'
         WHEN daily_performance_score >= 75 THEN 'Good'
         WHEN daily_performance_score >= 60 THEN 'Fair'
         ELSE 'Needs Improvement'
       END as performance_rating,
       calculated_at
     FROM daily_booking_stats
     WHERE stat_date = $1`,
    [today]
  );
  
  // Get today's bookings breakdown
  const bookingsResult = await query(
    `SELECT 
       status,
       COUNT(*) as count
     FROM bookings
     WHERE booking_date = $1
     GROUP BY status`,
    [today]
  );
  
  const stats = result.rows[0] || {
    stat_date: today,
    total_bookings: 0,
    attendance_count: 0,
    no_show_count: 0,
    cancelled_count: 0,
    attendance_percentage: 0,
    no_show_percentage: 0,
    daily_performance_score: 0,
    trend_vs_yesterday: 0,
    performance_rating: 'No Data',
  };
  
  res.json({
    success: true,
    data: {
      today: stats,
      breakdown: bookingsResult.rows,
    },
  });
});

/**
 * Get dashboard overview
 */
export const getDashboardOverview = asyncHandler(async (req: Request, res: Response) => {
  const today = new Date().toISOString().split('T')[0];
  
  // Today's stats
  await query('SELECT calculate_daily_stats($1)', [today]);
  
  const todayStats = await query(
    `SELECT * FROM daily_booking_stats WHERE stat_date = $1`,
    [today]
  );
  
  // This week's stats
  const weekStats = await query(
    `SELECT 
       SUM(total_bookings) as total_bookings,
       SUM(attendance_count) as attendance_count,
       SUM(no_show_count) as no_show_count,
       AVG(attendance_percentage) as avg_attendance_percentage,
       AVG(no_show_percentage) as avg_no_show_percentage,
       AVG(daily_performance_score) as avg_performance_score
     FROM daily_booking_stats
     WHERE stat_date >= CURRENT_DATE - INTERVAL '7 days'`
  );
  
  // This month's stats
  const monthStats = await query(
    `SELECT 
       SUM(total_bookings) as total_bookings,
       SUM(attendance_count) as attendance_count,
       SUM(no_show_count) as no_show_count,
       AVG(attendance_percentage) as avg_attendance_percentage,
       AVG(no_show_percentage) as avg_no_show_percentage,
       AVG(daily_performance_score) as avg_performance_score
     FROM daily_booking_stats
     WHERE stat_date >= DATE_TRUNC('month', CURRENT_DATE)`
  );
  
  // Total all-time stats
  const totalStats = await query(
    `SELECT 
       COUNT(*) as total_bookings,
       COUNT(*) FILTER (WHERE status = 'attended') as total_attended,
       COUNT(*) FILTER (WHERE status = 'no_show') as total_no_shows,
       COUNT(*) FILTER (WHERE status = 'cancelled') as total_cancelled
     FROM bookings`
  );
  
  // Upcoming bookings count
  const upcomingCount = await query(
    `SELECT COUNT(*) as count
     FROM bookings
     WHERE booking_date >= CURRENT_DATE AND status = 'scheduled'`
  );
  
  // Recent activity
  const recentActivity = await query(
    `SELECT 
       al.action,
       al.entity_type,
       al.details,
       al.created_at,
       u.username,
       CONCAT(u.first_name, ' ', u.last_name) as user_name
     FROM activity_logs al
     LEFT JOIN users u ON al.user_id = u.id
     ORDER BY al.created_at DESC
     LIMIT 10`
  );
  
  res.json({
    success: true,
    data: {
      today: todayStats.rows[0] || {},
      week: weekStats.rows[0],
      month: monthStats.rows[0],
      total: totalStats.rows[0],
      upcoming: upcomingCount.rows[0].count,
      recentActivity: recentActivity.rows,
    },
  });
});

/**
 * Get weekly trend data
 */
export const getWeeklyTrend = asyncHandler(async (req: Request, res: Response) => {
  const result = await query(
    `SELECT 
       stat_date,
       total_bookings,
       attendance_count,
       no_show_count,
       attendance_percentage,
       no_show_percentage,
       daily_performance_score,
       trend_vs_yesterday
     FROM daily_booking_stats
     WHERE stat_date >= CURRENT_DATE - INTERVAL '7 days'
     ORDER BY stat_date ASC`
  );
  
  res.json({
    success: true,
    data: {
      trend: result.rows,
    },
  });
});

/**
 * Get monthly trend data
 */
export const getMonthlyTrend = asyncHandler(async (req: Request, res: Response) => {
  const result = await query(
    `SELECT 
       stat_date,
       total_bookings,
       attendance_count,
       no_show_count,
       attendance_percentage,
       no_show_percentage,
       daily_performance_score
     FROM daily_booking_stats
     WHERE stat_date >= CURRENT_DATE - INTERVAL '30 days'
     ORDER BY stat_date ASC`
  );
  
  res.json({
    success: true,
    data: {
      trend: result.rows,
    },
  });
});

/**
 * Recalculate statistics for a date range
 */
export const recalculateStats = asyncHandler(async (req: Request, res: Response) => {
  const { startDate, endDate } = req.body;
  
  const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const end = endDate ? new Date(endDate) : new Date();
  
  const dates: string[] = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    dates.push(d.toISOString().split('T')[0]);
  }
  
  // Recalculate for each date
  for (const date of dates) {
    await query('SELECT calculate_daily_stats($1)', [date]);
  }
  
  // Emit real-time event
  io.emit('stats:recalculated', { startDate: start, endDate: end, count: dates.length });
  
  res.json({
    success: true,
    message: `Statistics recalculated for ${dates.length} days`,
    data: {
      datesProcessed: dates.length,
      startDate: start,
      endDate: end,
    },
  });
});

/**
 * Get performance summary
 */
export const getPerformanceSummary = asyncHandler(async (req: Request, res: Response) => {
  const { period = '30' } = req.query;
  
  const result = await query(
    `SELECT 
       COUNT(*) as total_days,
       AVG(total_bookings) as avg_daily_bookings,
       AVG(attendance_percentage) as avg_attendance_rate,
       AVG(no_show_percentage) as avg_no_show_rate,
       AVG(daily_performance_score) as avg_performance_score,
       MAX(total_bookings) as max_bookings_day,
       MIN(total_bookings) as min_bookings_day,
       MAX(daily_performance_score) as best_performance,
       MIN(daily_performance_score) as worst_performance
     FROM daily_booking_stats
     WHERE stat_date >= CURRENT_DATE - INTERVAL '${period} days'`
  );
  
  // Get best and worst days
  const bestDay = await query(
    `SELECT stat_date, total_bookings, daily_performance_score
     FROM daily_booking_stats
     WHERE stat_date >= CURRENT_DATE - INTERVAL '${period} days'
     ORDER BY daily_performance_score DESC
     LIMIT 1`
  );
  
  const worstDay = await query(
    `SELECT stat_date, total_bookings, daily_performance_score
     FROM daily_booking_stats
     WHERE stat_date >= CURRENT_DATE - INTERVAL '${period} days'
     ORDER BY daily_performance_score ASC
     LIMIT 1`
  );
  
  res.json({
    success: true,
    data: {
      summary: result.rows[0],
      bestDay: bestDay.rows[0],
      worstDay: worstDay.rows[0],
      period: `${period} days`,
    },
  });
});
