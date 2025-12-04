import { Request, Response } from 'express';
import { query, transaction } from '../config/database';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { logger } from '../utils/logger';
import { io } from '../server';

/**
 * Get all bookings with filters
 */
export const getBookings = asyncHandler(async (req: Request, res: Response) => {
  const {
    date,
    status,
    search,
    page = 1,
    limit = 50,
    sortBy = 'booking_date',
    sortOrder = 'DESC'
  } = req.query;

  const offset = (Number(page) - 1) * Number(limit);
  
  let whereConditions: string[] = [];
  let queryParams: any[] = [];
  let paramIndex = 1;

  if (date) {
    whereConditions.push(`booking_date = $${paramIndex++}`);
    queryParams.push(date);
  }

  if (status) {
    whereConditions.push(`status = $${paramIndex++}`);
    queryParams.push(status);
  }

  if (search) {
    whereConditions.push(`(patient_name ILIKE $${paramIndex} OR patient_phone ILIKE $${paramIndex} OR patient_email ILIKE $${paramIndex})`);
    queryParams.push(`%${search}%`);
    paramIndex++;
  }

  const whereClause = whereConditions.length > 0 
    ? 'WHERE ' + whereConditions.join(' AND ')
    : '';

  // Get total count
  const countResult = await query(
    `SELECT COUNT(*) as total FROM bookings ${whereClause}`,
    queryParams
  );
  const total = parseInt(countResult.rows[0].total);

  // Get bookings
  queryParams.push(limit, offset);
  const result = await query(
    `SELECT b.*, 
            u.username as created_by_username
     FROM bookings b
     LEFT JOIN users u ON b.created_by = u.id
     ${whereClause}
     ORDER BY ${sortBy} ${sortOrder}
     LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
    queryParams
  );

  res.json({
    success: true,
    data: {
      bookings: result.rows,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(total / Number(limit))
      }
    }
  });
});

/**
 * Get single booking by ID
 */
export const getBookingById = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const result = await query(
    `SELECT b.*, 
            u.username as created_by_username,
            u.email as created_by_email
     FROM bookings b
     LEFT JOIN users u ON b.created_by = u.id
     WHERE b.id = $1`,
    [id]
  );

  if (result.rows.length === 0) {
    throw new AppError('Booking not found', 404);
  }

  res.json({
    success: true,
    data: { booking: result.rows[0] }
  });
});

/**
 * Create new booking
 */
export const createBooking = asyncHandler(async (req: Request, res: Response) => {
  const {
    patientName,
    patientPhone,
    patientEmail,
    bookingDate,
    bookingTime,
    serviceType,
    notes
  } = req.body;

  const userId = req.user?.id;

  // Validate required fields
  if (!patientName || !bookingDate || !bookingTime) {
    throw new AppError('Patient name, booking date, and time are required', 400);
  }

  // Check for duplicate booking (same patient, date, and time)
  const duplicateCheck = await query(
    `SELECT id FROM bookings 
     WHERE patient_phone = $1 AND booking_date = $2 AND booking_time = $3
     AND status NOT IN ('cancelled')`,
    [patientPhone, bookingDate, bookingTime]
  );

  if (duplicateCheck.rows.length > 0) {
    throw new AppError('A booking already exists for this patient at the specified time', 409);
  }

  // Create booking
  const result = await query(
    `INSERT INTO bookings 
     (patient_name, patient_phone, patient_email, booking_date, booking_time, 
      service_type, notes, status, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'confirmed', $8)
     RETURNING *`,
    [patientName, patientPhone, patientEmail, bookingDate, bookingTime, serviceType, notes, userId]
  );

  const booking = result.rows[0];

  // Log activity
  await query(
    `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, description, metadata)
     VALUES ($1, 'booking.create', 'booking', $2, 'Created new booking', $3)`,
    [userId, booking.id, JSON.stringify({ patientName, bookingDate })]
  );

  // Send real-time notification
  io.emit('booking:created', { booking });

  // Send notification to managers
  const managerResult = await query(
    `SELECT DISTINCT u.id FROM users u
     JOIN role_permissions rp ON u.role_id = rp.role_id
     JOIN permissions p ON rp.permission_id = p.id
     WHERE p.name = 'bookings.view'`
  );

  for (const manager of managerResult.rows) {
    await query(
      `INSERT INTO notifications (user_id, type, title, message, priority, metadata)
       VALUES ($1, 'booking', 'New Booking Created', $2, 'normal', $3)`,
      [
        manager.id,
        `New booking for ${patientName} on ${bookingDate}`,
        JSON.stringify({ bookingId: booking.id })
      ]
    );
    io.to(`user:${manager.id}`).emit('notification:new', {
      type: 'booking',
      title: 'New Booking Created',
      message: `New booking for ${patientName} on ${bookingDate}`
    });
  }

  logger.info(`Booking created: ${booking.id} by user ${userId}`);

  res.status(201).json({
    success: true,
    message: 'Booking created successfully',
    data: { booking }
  });
});

/**
 * Update booking
 */
export const updateBooking = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const {
    patientName,
    patientPhone,
    patientEmail,
    bookingDate,
    bookingTime,
    serviceType,
    notes,
    status
  } = req.body;

  const userId = req.user?.id;

  // Check if booking exists
  const existingBooking = await query('SELECT * FROM bookings WHERE id = $1', [id]);
  if (existingBooking.rows.length === 0) {
    throw new AppError('Booking not found', 404);
  }

  const updateFields: string[] = [];
  const updateValues: any[] = [];
  let paramIndex = 1;

  if (patientName !== undefined) {
    updateFields.push(`patient_name = $${paramIndex++}`);
    updateValues.push(patientName);
  }
  if (patientPhone !== undefined) {
    updateFields.push(`patient_phone = $${paramIndex++}`);
    updateValues.push(patientPhone);
  }
  if (patientEmail !== undefined) {
    updateFields.push(`patient_email = $${paramIndex++}`);
    updateValues.push(patientEmail);
  }
  if (bookingDate !== undefined) {
    updateFields.push(`booking_date = $${paramIndex++}`);
    updateValues.push(bookingDate);
  }
  if (bookingTime !== undefined) {
    updateFields.push(`booking_time = $${paramIndex++}`);
    updateValues.push(bookingTime);
  }
  if (serviceType !== undefined) {
    updateFields.push(`service_type = $${paramIndex++}`);
    updateValues.push(serviceType);
  }
  if (notes !== undefined) {
    updateFields.push(`notes = $${paramIndex++}`);
    updateValues.push(notes);
  }
  if (status !== undefined) {
    updateFields.push(`status = $${paramIndex++}`);
    updateValues.push(status);
    
    // Set attended_at if status is attended
    if (status === 'attended') {
      updateFields.push(`attended_at = CURRENT_TIMESTAMP`);
    }
  }

  if (updateFields.length === 0) {
    throw new AppError('No fields to update', 400);
  }

  updateValues.push(id);

  const result = await query(
    `UPDATE bookings 
     SET ${updateFields.join(', ')}
     WHERE id = $${paramIndex}
     RETURNING *`,
    updateValues
  );

  const booking = result.rows[0];

  // Log activity
  await query(
    `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, description, metadata)
     VALUES ($1, 'booking.update', 'booking', $2, 'Updated booking', $3)`,
    [userId, id, JSON.stringify({ updates: Object.keys(req.body) })]
  );

  // Send real-time update
  io.emit('booking:updated', { booking });

  logger.info(`Booking updated: ${id} by user ${userId}`);

  res.json({
    success: true,
    message: 'Booking updated successfully',
    data: { booking }
  });
});

/**
 * Mark booking as attended
 */
export const markAttended = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const userId = req.user?.id;

  const result = await query(
    `UPDATE bookings 
     SET status = 'attended', attended_at = CURRENT_TIMESTAMP
     WHERE id = $1
     RETURNING *`,
    [id]
  );

  if (result.rows.length === 0) {
    throw new AppError('Booking not found', 404);
  }

  const booking = result.rows[0];

  // Log activity
  await query(
    `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, description)
     VALUES ($1, 'booking.mark_attended', 'booking', $2, 'Marked booking as attended')`,
    [userId, id]
  );

  // Send real-time update
  io.emit('booking:updated', { booking });

  res.json({
    success: true,
    message: 'Booking marked as attended',
    data: { booking }
  });
});

/**
 * Mark booking as no-show
 */
export const markNoShow = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const userId = req.user?.id;

  const result = await query(
    `UPDATE bookings 
     SET status = 'no_show'
     WHERE id = $1
     RETURNING *`,
    [id]
  );

  if (result.rows.length === 0) {
    throw new AppError('Booking not found', 404);
  }

  const booking = result.rows[0];

  // Log activity
  await query(
    `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, description)
     VALUES ($1, 'booking.mark_no_show', 'booking', $2, 'Marked booking as no-show')`,
    [userId, id]
  );

  // Send real-time update
  io.emit('booking:updated', { booking });

  // Check if no-show rate is high and send alert
  const dateStats = await query(
    'SELECT no_show_rate FROM booking_analytics WHERE booking_date = $1',
    [booking.booking_date]
  );

  if (dateStats.rows.length > 0 && dateStats.rows[0].no_show_rate > 15) {
    // Send high no-show alert to managers
    const managerResult = await query(
      `SELECT DISTINCT u.id FROM users u
       JOIN role_permissions rp ON u.role_id = rp.role_id
       JOIN permissions p ON rp.permission_id = p.id
       WHERE p.name = 'analytics.view'`
    );

    for (const manager of managerResult.rows) {
      await query(
        `INSERT INTO notifications (user_id, type, title, message, priority, metadata)
         VALUES ($1, 'alert', 'High No-Show Rate Alert', $2, 'urgent', $3)`,
        [
          manager.id,
          `No-show rate for ${booking.booking_date} has exceeded 15%`,
          JSON.stringify({ date: booking.booking_date, rate: dateStats.rows[0].no_show_rate })
        ]
      );
      io.to(`user:${manager.id}`).emit('notification:urgent', {
        type: 'alert',
        title: 'High No-Show Rate Alert',
        message: `No-show rate for ${booking.booking_date} has exceeded 15%`
      });
    }
  }

  res.json({
    success: true,
    message: 'Booking marked as no-show',
    data: { booking }
  });
});

/**
 * Cancel booking
 */
export const cancelBooking = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { reason } = req.body;
  const userId = req.user?.id;

  const result = await query(
    `UPDATE bookings 
     SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP, cancellation_reason = $1
     WHERE id = $2
     RETURNING *`,
    [reason, id]
  );

  if (result.rows.length === 0) {
    throw new AppError('Booking not found', 404);
  }

  const booking = result.rows[0];

  // Log activity
  await query(
    `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, description, metadata)
     VALUES ($1, 'booking.cancel', 'booking', $2, 'Cancelled booking', $3)`,
    [userId, id, JSON.stringify({ reason })]
  );

  // Send real-time update
  io.emit('booking:cancelled', { booking });

  res.json({
    success: true,
    message: 'Booking cancelled successfully',
    data: { booking }
  });
});

/**
 * Delete booking
 */
export const deleteBooking = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const userId = req.user?.id;

  const result = await query('DELETE FROM bookings WHERE id = $1 RETURNING *', [id]);

  if (result.rows.length === 0) {
    throw new AppError('Booking not found', 404);
  }

  // Log activity
  await query(
    `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, description)
     VALUES ($1, 'booking.delete', 'booking', $2, 'Deleted booking')`,
    [userId, id]
  );

  // Send real-time update
  io.emit('booking:deleted', { bookingId: id });

  res.json({
    success: true,
    message: 'Booking deleted successfully'
  });
});

/**
 * Get daily booking statistics
 */
export const getDailyStats = asyncHandler(async (req: Request, res: Response) => {
  const { date = new Date().toISOString().split('T')[0] } = req.query;

  const result = await query(
    `SELECT 
      booking_date as date,
      total_bookings,
      total_attended,
      total_no_show,
      total_cancelled,
      attendance_rate,
      no_show_rate,
      trend_vs_yesterday,
      performance_score,
      ai_predictions,
      ai_recommendations,
      anomaly_detected,
      anomaly_description
     FROM booking_analytics
     WHERE booking_date = $1`,
    [date]
  );

  if (result.rows.length === 0) {
    // Calculate stats if not exists
    const statsResult = await query(
      'SELECT * FROM calculate_daily_stats($1)',
      [date]
    );
    
    res.json({
      success: true,
      data: {
        stats: statsResult.rows[0],
        generated: true
      }
    });
    return;
  }

  res.json({
    success: true,
    data: { stats: result.rows[0] }
  });
});

export default {
  getBookings,
  getBookingById,
  createBooking,
  updateBooking,
  markAttended,
  markNoShow,
  cancelBooking,
  deleteBooking,
  getDailyStats
};
