import { Request, Response } from 'express';
import { query } from '../config/database';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { logger } from '../utils/logger';

/**
 * AI Analytics Engine
 * Provides pattern detection, forecasting, and recommendations
 */

interface DailyData {
  booking_date: string;
  total_bookings: number;
  total_attended: number;
  total_no_show: number;
  attendance_rate: number;
  no_show_rate: number;
}

/**
 * Simple moving average calculation
 */
function calculateMovingAverage(data: number[], window: number): number[] {
  const result: number[] = [];
  for (let i = 0; i < data.length; i++) {
    const start = Math.max(0, i - window + 1);
    const subset = data.slice(start, i + 1);
    const average = subset.reduce((a, b) => a + b, 0) / subset.length;
    result.push(average);
  }
  return result;
}

/**
 * Detect patterns in booking data
 */
function detectPatterns(data: DailyData[]): any {
  if (data.length < 7) {
    return {
      trend: 'insufficient_data',
      weeklyPattern: null,
      seasonality: null
    };
  }

  // Calculate trend (last 7 days vs previous 7 days)
  const recentBookings = data.slice(0, 7).reduce((sum, d) => sum + d.total_bookings, 0) / 7;
  const previousBookings = data.slice(7, 14).reduce((sum, d) => sum + d.total_bookings, 0) / 7;
  const trendDirection = recentBookings > previousBookings ? 'increasing' : 'decreasing';
  const trendPercentage = ((recentBookings - previousBookings) / previousBookings) * 100;

  // Weekly pattern (day of week analysis)
  const dayOfWeekStats: { [key: number]: { bookings: number[], attendance: number[] } } = {};
  data.forEach(d => {
    const date = new Date(d.booking_date);
    const dayOfWeek = date.getDay();
    if (!dayOfWeekStats[dayOfWeek]) {
      dayOfWeekStats[dayOfWeek] = { bookings: [], attendance: [] };
    }
    dayOfWeekStats[dayOfWeek].bookings.push(d.total_bookings);
    dayOfWeekStats[dayOfWeek].attendance.push(d.attendance_rate);
  });

  const weeklyPattern = Object.entries(dayOfWeekStats).map(([day, stats]) => ({
    day: parseInt(day),
    dayName: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][parseInt(day)],
    avgBookings: stats.bookings.reduce((a, b) => a + b, 0) / stats.bookings.length,
    avgAttendance: stats.attendance.reduce((a, b) => a + b, 0) / stats.attendance.length
  }));

  return {
    trend: trendDirection,
    trendPercentage: trendPercentage.toFixed(2),
    weeklyPattern,
    peakDay: weeklyPattern.sort((a, b) => b.avgBookings - a.avgBookings)[0],
    lowestDay: weeklyPattern.sort((a, b) => a.avgBookings - b.avgBookings)[0]
  };
}

/**
 * Forecast future bookings
 */
function forecastBookings(data: DailyData[], daysAhead: number = 7): any {
  if (data.length < 14) {
    return {
      confidence: 'low',
      predictions: []
    };
  }

  const bookings = data.map(d => d.total_bookings);
  const movingAvg = calculateMovingAverage(bookings, 7);
  const recentAvg = movingAvg[movingAvg.length - 1];

  // Simple linear regression for trend
  const xValues = data.map((_, i) => i);
  const yValues = bookings;
  const n = xValues.length;
  
  const sumX = xValues.reduce((a, b) => a + b, 0);
  const sumY = yValues.reduce((a, b) => a + b, 0);
  const sumXY = xValues.reduce((sum, x, i) => sum + x * yValues[i], 0);
  const sumXX = xValues.reduce((sum, x) => sum + x * x, 0);
  
  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  // Generate predictions
  const predictions = [];
  for (let i = 1; i <= daysAhead; i++) {
    const predictedBookings = Math.round(slope * (n + i) + intercept);
    const confidence = predictedBookings > 0 ? Math.min(95, 100 - (i * 5)) : 50;
    
    predictions.push({
      daysAhead: i,
      predictedBookings: Math.max(0, predictedBookings),
      confidence: confidence,
      range: {
        low: Math.max(0, Math.round(predictedBookings * 0.85)),
        high: Math.round(predictedBookings * 1.15)
      }
    });
  }

  return {
    confidence: 'medium',
    algorithm: 'linear_regression',
    predictions,
    baselineAverage: Math.round(recentAvg)
  };
}

/**
 * Detect anomalies in booking patterns
 */
function detectAnomalies(data: DailyData[]): any {
  if (data.length < 7) {
    return { anomalies: [], hasAnomalies: false };
  }

  const bookings = data.map(d => d.total_bookings);
  const mean = bookings.reduce((a, b) => a + b, 0) / bookings.length;
  const stdDev = Math.sqrt(
    bookings.reduce((sum, value) => sum + Math.pow(value - mean, 2), 0) / bookings.length
  );

  const anomalies = data.filter((d, i) => {
    const zScore = Math.abs((d.total_bookings - mean) / stdDev);
    return zScore > 2; // More than 2 standard deviations
  }).map(d => ({
    date: d.booking_date,
    bookings: d.total_bookings,
    deviation: ((d.total_bookings - mean) / mean * 100).toFixed(2) + '%',
    type: d.total_bookings > mean ? 'spike' : 'drop'
  }));

  return {
    anomalies,
    hasAnomalies: anomalies.length > 0,
    mean: Math.round(mean),
    stdDev: Math.round(stdDev)
  };
}

/**
 * Generate AI recommendations
 */
function generateRecommendations(data: DailyData[], patterns: any, forecast: any, anomalies: any): string[] {
  const recommendations: string[] = [];

  // Attendance rate recommendations
  const avgAttendance = data.reduce((sum, d) => sum + d.attendance_rate, 0) / data.length;
  if (avgAttendance < 75) {
    recommendations.push('⚠️ Low attendance rate detected. Consider implementing reminder system.');
  } else if (avgAttendance > 90) {
    recommendations.push('✅ Excellent attendance rate! Current processes are working well.');
  }

  // No-show recommendations
  const avgNoShow = data.reduce((sum, d) => sum + d.no_show_rate, 0) / data.length;
  if (avgNoShow > 15) {
    recommendations.push('📞 High no-show rate. Implement confirmation calls 24 hours before appointments.');
  }

  // Trend recommendations
  if (patterns.trend === 'decreasing' && Math.abs(parseFloat(patterns.trendPercentage)) > 10) {
    recommendations.push('📉 Booking trend is decreasing. Review marketing and outreach strategies.');
  } else if (patterns.trend === 'increasing' && Math.abs(parseFloat(patterns.trendPercentage)) > 10) {
    recommendations.push('📈 Bookings are growing! Ensure adequate staffing levels.');
  }

  // Weekly pattern recommendations
  if (patterns.weeklyPattern) {
    const peakDay = patterns.peakDay;
    const lowestDay = patterns.lowestDay;
    if (peakDay && lowestDay && peakDay.avgBookings > lowestDay.avgBookings * 2) {
      recommendations.push(`📅 ${peakDay.dayName} is your busiest day. Consider adding staff or extending hours.`);
      recommendations.push(`📅 ${lowestDay.dayName} has low bookings. Consider promotional offers.`);
    }
  }

  // Anomaly recommendations
  if (anomalies.hasAnomalies) {
    recommendations.push('🔍 Unusual patterns detected. Review recent changes or external factors.');
  }

  // Capacity recommendations
  const recentBookings = data.slice(0, 7);
  const maxBookings = Math.max(...recentBookings.map(d => d.total_bookings));
  if (maxBookings > 30) {
    recommendations.push('⚡ High booking volume. Consider optimizing scheduling to reduce wait times.');
  }

  return recommendations.length > 0 ? recommendations : ['✅ All metrics are within normal range. Continue current operations.'];
}

/**
 * Get comprehensive analytics
 */
export const getAnalytics = asyncHandler(async (req: Request, res: Response) => {
  const { days = 30 } = req.query;

  // Get historical data
  const result = await query<DailyData>(
    `SELECT booking_date, total_bookings, total_attended, total_no_show,
            attendance_rate, no_show_rate
     FROM booking_analytics
     ORDER BY booking_date DESC
     LIMIT $1`,
    [days]
  );

  if (result.rows.length === 0) {
    throw new AppError('No analytics data available', 404);
  }

  const data = result.rows;

  // Run AI analysis
  const patterns = detectPatterns(data);
  const forecast = forecastBookings(data);
  const anomalies = detectAnomalies(data);
  const recommendations = generateRecommendations(data, patterns, forecast, anomalies);

  // Calculate overall performance score
  const avgAttendance = data.reduce((sum, d) => sum + d.attendance_rate, 0) / data.length;
  const performanceScore = Math.round(avgAttendance);

  res.json({
    success: true,
    data: {
      summary: {
        totalDays: data.length,
        avgBookingsPerDay: Math.round(data.reduce((sum, d) => sum + d.total_bookings, 0) / data.length),
        avgAttendanceRate: avgAttendance.toFixed(2),
        avgNoShowRate: (data.reduce((sum, d) => sum + d.no_show_rate, 0) / data.length).toFixed(2),
        performanceScore
      },
      patterns,
      forecast,
      anomalies,
      recommendations,
      generatedAt: new Date().toISOString()
    }
  });
});

/**
 * Get pattern analysis
 */
export const getPatterns = asyncHandler(async (req: Request, res: Response) => {
  const result = await query<DailyData>(
    `SELECT booking_date, total_bookings, total_attended, total_no_show,
            attendance_rate, no_show_rate
     FROM booking_analytics
     ORDER BY booking_date DESC
     LIMIT 30`
  );

  const patterns = detectPatterns(result.rows);

  res.json({
    success: true,
    data: { patterns }
  });
});

/**
 * Get forecast
 */
export const getForecast = asyncHandler(async (req: Request, res: Response) => {
  const { days = 7 } = req.query;

  const result = await query<DailyData>(
    `SELECT booking_date, total_bookings, total_attended, total_no_show,
            attendance_rate, no_show_rate
     FROM booking_analytics
     ORDER BY booking_date DESC
     LIMIT 30`
  );

  const forecast = forecastBookings(result.rows, Number(days));

  res.json({
    success: true,
    data: { forecast }
  });
});

/**
 * Get recommendations
 */
export const getRecommendations = asyncHandler(async (req: Request, res: Response) => {
  const result = await query<DailyData>(
    `SELECT booking_date, total_bookings, total_attended, total_no_show,
            attendance_rate, no_show_rate
     FROM booking_analytics
     ORDER BY booking_date DESC
     LIMIT 30`
  );

  const data = result.rows;
  const patterns = detectPatterns(data);
  const forecast = forecastBookings(data);
  const anomalies = detectAnomalies(data);
  const recommendations = generateRecommendations(data, patterns, forecast, anomalies);

  res.json({
    success: true,
    data: { recommendations }
  });
});

export default {
  getAnalytics,
  getPatterns,
  getForecast,
  getRecommendations
};
