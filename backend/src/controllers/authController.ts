import { Request, Response } from 'express';
import { query, transaction, getUserPermissions } from '../config/database';
import { generateTokens, hashToken, verifyRefreshToken } from '../utils/jwt';
import { comparePassword, hashPassword, validatePasswordStrength, validatePasswordPattern } from '../utils/password';
import { logger } from '../utils/logger';
import { AppError, asyncHandler } from '../middleware/errorHandler';

/**
 * Login controller
 */
export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password, username } = req.body;
  const ipAddress = req.ip;
  const userAgent = req.get('user-agent');

  // Find user by email or username
  const identifier = email || username;
  if (!identifier || !password) {
    throw new AppError('Email/username and password are required', 400);
  }

  const userResult = await query(
    `SELECT id, username, email, password_hash, role_id, is_active, 
            failed_login_attempts, locked_until
     FROM users 
     WHERE (email = $1 OR username = $1)`,
    [identifier]
  );

  if (userResult.rows.length === 0) {
    throw new AppError('Invalid credentials', 401);
  }

  const user = userResult.rows[0];

  // Check if user is active
  if (!user.is_active) {
    throw new AppError('Your account has been deactivated. Please contact support.', 403);
  }

  // Check if user is locked
  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    const minutesRemaining = Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 60000);
    throw new AppError(`Account is locked. Please try again in ${minutesRemaining} minutes.`, 403);
  }

  // Verify password
  const isValidPassword = await comparePassword(password, user.password_hash);

  if (!isValidPassword) {
    // Increment failed login attempts
    const newAttempts = (user.failed_login_attempts || 0) + 1;
    const maxAttempts = parseInt(process.env.MAX_LOGIN_ATTEMPTS || '5');
    
    if (newAttempts >= maxAttempts) {
      // Lock account
      const lockoutDuration = parseInt(process.env.LOCKOUT_DURATION || '15'); // minutes
      await query(
        `UPDATE users 
         SET failed_login_attempts = $1, 
             locked_until = CURRENT_TIMESTAMP + INTERVAL '${lockoutDuration} minutes'
         WHERE id = $2`,
        [newAttempts, user.id]
      );
      
      // Log failed attempt
      await query(
        `INSERT INTO activity_logs (user_id, action, description, ip_address, user_agent, metadata)
         VALUES ($1, 'user.login.failed', 'Account locked due to multiple failed attempts', $2, $3, $4)`,
        [user.id, ipAddress, userAgent, JSON.stringify({ attempts: newAttempts })]
      );
      
      throw new AppError(`Too many failed attempts. Account locked for ${lockoutDuration} minutes.`, 403);
    } else {
      await query(
        'UPDATE users SET failed_login_attempts = $1 WHERE id = $2',
        [newAttempts, user.id]
      );
      
      // Log failed attempt
      await query(
        `INSERT INTO activity_logs (user_id, action, description, ip_address, user_agent, metadata)
         VALUES ($1, 'user.login.failed', 'Invalid password', $2, $3, $4)`,
        [user.id, ipAddress, userAgent, JSON.stringify({ attempts: newAttempts })]
      );
      
      throw new AppError('Invalid credentials', 401);
    }
  }

  // Reset failed attempts on successful login
  await query(
    'UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login = CURRENT_TIMESTAMP WHERE id = $1',
    [user.id]
  );

  // Generate tokens
  const tokens = generateTokens({
    userId: user.id,
    email: user.email,
    username: user.username,
    roleId: user.role_id
  });

  // Store session
  const tokenHash = hashToken(tokens.accessToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  await query(
    `INSERT INTO sessions (user_id, token_hash, ip_address, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [user.id, tokenHash, ipAddress, userAgent, expiresAt]
  );

  // Get user permissions
  const permissions = await getUserPermissions(user.id);

  // Log successful login
  await query(
    `INSERT INTO activity_logs (user_id, action, description, ip_address, user_agent)
     VALUES ($1, 'user.login', 'User logged in successfully', $2, $3)`,
    [user.id, ipAddress, userAgent]
  );

  logger.info(`User logged in: ${user.email}`);

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        roleId: user.role_id
      },
      tokens,
      permissions
    }
  });
});

/**
 * Logout controller
 */
export const logout = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const token = req.headers.authorization?.split(' ')[1];

  if (token) {
    const tokenHash = hashToken(token);
    await query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
  }

  // Log logout
  if (userId) {
    await query(
      `INSERT INTO activity_logs (user_id, action, description, ip_address)
       VALUES ($1, 'user.logout', 'User logged out', $2)`,
      [userId, req.ip]
    );
  }

  logger.info(`User logged out: ${userId}`);

  res.json({
    success: true,
    message: 'Logout successful'
  });
});

/**
 * Refresh token controller
 */
export const refreshToken = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw new AppError('Refresh token is required', 400);
  }

  // Verify refresh token
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch (error: any) {
    throw new AppError(error.message || 'Invalid refresh token', 401);
  }

  // Check if user exists
  const userResult = await query(
    'SELECT id, email, username, role_id, is_active FROM users WHERE id = $1',
    [decoded.userId]
  );

  if (userResult.rows.length === 0) {
    throw new AppError('User not found', 401);
  }

  const user = userResult.rows[0];

  if (!user.is_active) {
    throw new AppError('User account is deactivated', 403);
  }

  // Generate new tokens
  const tokens = generateTokens({
    userId: user.id,
    email: user.email,
    username: user.username,
    roleId: user.role_id
  });

  // Update session
  const tokenHash = hashToken(tokens.accessToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await query(
    `INSERT INTO sessions (user_id, token_hash, ip_address, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [user.id, tokenHash, req.ip, req.get('user-agent'), expiresAt]
  );

  res.json({
    success: true,
    message: 'Token refreshed successfully',
    data: { tokens }
  });
});

/**
 * Get current user profile
 */
export const getProfile = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;

  if (!userId) {
    throw new AppError('User not authenticated', 401);
  }

  const result = await query(
    `SELECT u.id, u.username, u.email, u.first_name, u.last_name, u.phone,
            u.avatar_url, u.timezone, u.language, u.is_active, u.is_verified,
            u.last_login, u.created_at, r.name as role_name, r.display_name as role_display_name
     FROM users u
     LEFT JOIN roles r ON u.role_id = r.id
     WHERE u.id = $1`,
    [userId]
  );

  if (result.rows.length === 0) {
    throw new AppError('User not found', 404);
  }

  const user = result.rows[0];
  const permissions = await getUserPermissions(userId);

  res.json({
    success: true,
    data: {
      user,
      permissions
    }
  });
});

/**
 * Update user profile
 */
export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const { firstName, lastName, phone, timezone, language } = req.body;

  if (!userId) {
    throw new AppError('User not authenticated', 401);
  }

  const updateFields: string[] = [];
  const updateValues: any[] = [];
  let paramIndex = 1;

  if (firstName !== undefined) {
    updateFields.push(`first_name = $${paramIndex++}`);
    updateValues.push(firstName);
  }
  if (lastName !== undefined) {
    updateFields.push(`last_name = $${paramIndex++}`);
    updateValues.push(lastName);
  }
  if (phone !== undefined) {
    updateFields.push(`phone = $${paramIndex++}`);
    updateValues.push(phone);
  }
  if (timezone !== undefined) {
    updateFields.push(`timezone = $${paramIndex++}`);
    updateValues.push(timezone);
  }
  if (language !== undefined) {
    updateFields.push(`language = $${paramIndex++}`);
    updateValues.push(language);
  }

  if (updateFields.length === 0) {
    throw new AppError('No fields to update', 400);
  }

  updateValues.push(userId);

  const result = await query(
    `UPDATE users 
     SET ${updateFields.join(', ')}
     WHERE id = $${paramIndex}
     RETURNING id, username, email, first_name, last_name, phone, timezone, language`,
    updateValues
  );

  // Log activity
  await query(
    `INSERT INTO activity_logs (user_id, action, description, metadata)
     VALUES ($1, 'user.profile.update', 'User updated profile', $2)`,
    [userId, JSON.stringify({ fields: Object.keys(req.body) })]
  );

  res.json({
    success: true,
    message: 'Profile updated successfully',
    data: { user: result.rows[0] }
  });
});

/**
 * Change password
 */
export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const { currentPassword, newPassword } = req.body;

  if (!userId) {
    throw new AppError('User not authenticated', 401);
  }

  if (!currentPassword || !newPassword) {
    throw new AppError('Current password and new password are required', 400);
  }

  // Get current user
  const userResult = await query(
    'SELECT id, email, username, password_hash, first_name, last_name FROM users WHERE id = $1',
    [userId]
  );

  if (userResult.rows.length === 0) {
    throw new AppError('User not found', 404);
  }

  const user = userResult.rows[0];

  // Verify current password
  const isValidPassword = await comparePassword(currentPassword, user.password_hash);
  if (!isValidPassword) {
    throw new AppError('Current password is incorrect', 401);
  }

  // Validate new password strength
  const passwordValidation = validatePasswordStrength(newPassword);
  if (!passwordValidation.isValid) {
    throw new AppError('Password does not meet requirements', 400, {
      errors: passwordValidation.errors,
      strength: passwordValidation.strength
    });
  }

  // Validate password pattern
  const patternValidation = validatePasswordPattern(newPassword, {
    email: user.email,
    username: user.username,
    firstName: user.first_name,
    lastName: user.last_name
  });

  if (!patternValidation.isValid) {
    throw new AppError(patternValidation.error!, 400);
  }

  // Hash new password
  const newPasswordHash = await hashPassword(newPassword);

  // Update password
  await query(
    'UPDATE users SET password_hash = $1 WHERE id = $2',
    [newPasswordHash, userId]
  );

  // Invalidate all sessions except current
  const currentToken = req.headers.authorization?.split(' ')[1];
  if (currentToken) {
    const currentTokenHash = hashToken(currentToken);
    await query(
      'DELETE FROM sessions WHERE user_id = $1 AND token_hash != $2',
      [userId, currentTokenHash]
    );
  }

  // Log activity
  await query(
    `INSERT INTO activity_logs (user_id, action, description, ip_address)
     VALUES ($1, 'user.password.change', 'User changed password', $2)`,
    [userId, req.ip]
  );

  logger.info(`Password changed for user: ${user.email}`);

  res.json({
    success: true,
    message: 'Password changed successfully'
  });
});

export default {
  login,
  logout,
  refreshToken,
  getProfile,
  updateProfile,
  changePassword
};
