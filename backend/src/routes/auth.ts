import { Router } from 'express';
import { body } from 'express-validator';
import * as authController from '../controllers/authController';
import { authenticate } from '../middleware/auth';
import { validate, trimStrings } from '../middleware/validation';
import { authRateLimiter } from '../middleware/rateLimiter';

const router = Router();

/**
 * @route   POST /api/auth/login
 * @desc    Login user
 * @access  Public
 */
router.post(
  '/login',
  authRateLimiter,
  trimStrings,
  validate([
    body('email').optional().isEmail().normalizeEmail(),
    body('username').optional().isString().isLength({ min: 3, max: 50 }),
    body('password').isString().notEmpty()
  ]),
  authController.login
);

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user
 * @access  Private
 */
router.post('/logout', authenticate, authController.logout);

/**
 * @route   POST /api/auth/refresh
 * @desc    Refresh access token
 * @access  Public
 */
router.post(
  '/refresh',
  validate([
    body('refreshToken').isString().notEmpty()
  ]),
  authController.refreshToken
);

/**
 * @route   GET /api/auth/profile
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/profile', authenticate, authController.getProfile);

/**
 * @route   PUT /api/auth/profile
 * @desc    Update user profile
 * @access  Private
 */
router.put(
  '/profile',
  authenticate,
  trimStrings,
  validate([
    body('firstName').optional().isString().isLength({ max: 100 }),
    body('lastName').optional().isString().isLength({ max: 100 }),
    body('phone').optional().isString().isLength({ max: 20 }),
    body('timezone').optional().isString(),
    body('language').optional().isString().isLength({ max: 10 })
  ]),
  authController.updateProfile
);

/**
 * @route   POST /api/auth/change-password
 * @desc    Change user password
 * @access  Private
 */
router.post(
  '/change-password',
  authenticate,
  validate([
    body('currentPassword').isString().notEmpty(),
    body('newPassword').isString().isLength({ min: 8, max: 128 })
  ]),
  authController.changePassword
);

export default router;
