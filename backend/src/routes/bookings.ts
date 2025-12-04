import { Router } from 'express';
import { body, param, query } from 'express-validator';
import * as bookingController from '../controllers/bookingController';
import { authenticate, requirePermission } from '../middleware/auth';
import { validate, trimStrings } from '../middleware/validation';

const router = Router();

// All booking routes require authentication
router.use(authenticate);

/**
 * @route   GET /api/bookings
 * @desc    Get all bookings with filters
 * @access  Private (requires bookings.view permission)
 */
router.get(
  '/',
  requirePermission('bookings.view'),
  validate([
    query('date').optional().isISO8601().toDate(),
    query('status').optional().isIn(['pending', 'confirmed', 'attended', 'no_show', 'cancelled']),
    query('search').optional().isString(),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('sortBy').optional().isString(),
    query('sortOrder').optional().isIn(['ASC', 'DESC'])
  ]),
  bookingController.getBookings
);

/**
 * @route   GET /api/bookings/stats/daily
 * @desc    Get daily booking statistics
 * @access  Private (requires dashboard.view permission)
 */
router.get(
  '/stats/daily',
  requirePermission('dashboard.view'),
  validate([
    query('date').optional().isISO8601().toDate()
  ]),
  bookingController.getDailyStats
);

/**
 * @route   GET /api/bookings/:id
 * @desc    Get booking by ID
 * @access  Private (requires bookings.view permission)
 */
router.get(
  '/:id',
  requirePermission('bookings.view'),
  validate([
    param('id').isInt()
  ]),
  bookingController.getBookingById
);

/**
 * @route   POST /api/bookings
 * @desc    Create new booking
 * @access  Private (requires bookings.create permission)
 */
router.post(
  '/',
  requirePermission('bookings.create'),
  trimStrings,
  validate([
    body('patientName').isString().notEmpty().isLength({ max: 200 }),
    body('patientPhone').optional().isString().isLength({ max: 20 }),
    body('patientEmail').optional().isEmail().normalizeEmail(),
    body('bookingDate').isISO8601().toDate(),
    body('bookingTime').matches(/^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/),
    body('serviceType').optional().isString().isLength({ max: 100 }),
    body('notes').optional().isString()
  ]),
  bookingController.createBooking
);

/**
 * @route   PUT /api/bookings/:id
 * @desc    Update booking
 * @access  Private (requires bookings.edit permission)
 */
router.put(
  '/:id',
  requirePermission('bookings.edit'),
  trimStrings,
  validate([
    param('id').isInt(),
    body('patientName').optional().isString().isLength({ max: 200 }),
    body('patientPhone').optional().isString().isLength({ max: 20 }),
    body('patientEmail').optional().isEmail().normalizeEmail(),
    body('bookingDate').optional().isISO8601().toDate(),
    body('bookingTime').optional().matches(/^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/),
    body('serviceType').optional().isString().isLength({ max: 100 }),
    body('notes').optional().isString(),
    body('status').optional().isIn(['pending', 'confirmed', 'attended', 'no_show', 'cancelled'])
  ]),
  bookingController.updateBooking
);

/**
 * @route   PATCH /api/bookings/:id/attended
 * @desc    Mark booking as attended
 * @access  Private (requires bookings.mark_attended permission)
 */
router.patch(
  '/:id/attended',
  requirePermission('bookings.mark_attended'),
  validate([
    param('id').isInt()
  ]),
  bookingController.markAttended
);

/**
 * @route   PATCH /api/bookings/:id/no-show
 * @desc    Mark booking as no-show
 * @access  Private (requires bookings.mark_no_show permission)
 */
router.patch(
  '/:id/no-show',
  requirePermission('bookings.mark_no_show'),
  validate([
    param('id').isInt()
  ]),
  bookingController.markNoShow
);

/**
 * @route   PATCH /api/bookings/:id/cancel
 * @desc    Cancel booking
 * @access  Private (requires bookings.cancel permission)
 */
router.patch(
  '/:id/cancel',
  requirePermission('bookings.cancel'),
  validate([
    param('id').isInt(),
    body('reason').optional().isString()
  ]),
  bookingController.cancelBooking
);

/**
 * @route   DELETE /api/bookings/:id
 * @desc    Delete booking
 * @access  Private (requires bookings.delete permission)
 */
router.delete(
  '/:id',
  requirePermission('bookings.delete'),
  validate([
    param('id').isInt()
  ]),
  bookingController.deleteBooking
);

export default router;
