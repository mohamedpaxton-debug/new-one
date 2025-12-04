import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, extractTokenFromHeader, DecodedToken } from '../utils/jwt';
import { query, checkUserPermission } from '../config/database';
import { logger } from '../utils/logger';

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        email: string;
        username: string;
        roleId: number;
        permissions?: string[];
      };
    }
  }
}

/**
 * Authenticate user with JWT token
 */
export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      res.status(401).json({
        success: false,
        message: 'No authentication token provided'
      });
      return;
    }

    // Verify token
    let decoded: DecodedToken;
    try {
      decoded = verifyAccessToken(token);
    } catch (error: any) {
      res.status(401).json({
        success: false,
        message: error.message || 'Invalid or expired token'
      });
      return;
    }

    // Check if user exists and is active
    const userResult = await query(
      `SELECT id, email, username, role_id, is_active 
       FROM users 
       WHERE id = $1`,
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      res.status(401).json({
        success: false,
        message: 'User not found'
      });
      return;
    }

    const user = userResult.rows[0];

    if (!user.is_active) {
      res.status(403).json({
        success: false,
        message: 'User account is deactivated'
      });
      return;
    }

    // Attach user to request
    req.user = {
      id: user.id,
      email: user.email,
      username: user.username,
      roleId: user.role_id
    };

    // Update last activity
    await query(
      'UPDATE sessions SET last_activity = CURRENT_TIMESTAMP WHERE user_id = $1',
      [user.id]
    );

    next();
  } catch (error) {
    logger.error('Authentication error:', error);
    res.status(500).json({
      success: false,
      message: 'Authentication failed'
    });
  }
}

/**
 * Check if user has specific permission
 */
export function requirePermission(permissionName: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
        return;
      }

      const hasPermission = await checkUserPermission(req.user.id, permissionName);

      if (!hasPermission) {
        logger.warn(`Permission denied: ${req.user.username} attempted ${permissionName}`);
        res.status(403).json({
          success: false,
          message: 'You do not have permission to perform this action',
          requiredPermission: permissionName
        });
        return;
      }

      next();
    } catch (error) {
      logger.error('Permission check error:', error);
      res.status(500).json({
        success: false,
        message: 'Permission check failed'
      });
    }
  };
}

/**
 * Check if user has any of the specified permissions
 */
export function requireAnyPermission(permissionNames: string[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
        return;
      }

      for (const permission of permissionNames) {
        const hasPermission = await checkUserPermission(req.user.id, permission);
        if (hasPermission) {
          next();
          return;
        }
      }

      logger.warn(`Permission denied: ${req.user.username} attempted one of ${permissionNames.join(', ')}`);
      res.status(403).json({
        success: false,
        message: 'You do not have permission to perform this action',
        requiredPermissions: permissionNames
      });
    } catch (error) {
      logger.error('Permission check error:', error);
      res.status(500).json({
        success: false,
        message: 'Permission check failed'
      });
    }
  };
}

/**
 * Check if user has all of the specified permissions
 */
export function requireAllPermissions(permissionNames: string[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
        return;
      }

      for (const permission of permissionNames) {
        const hasPermission = await checkUserPermission(req.user.id, permission);
        if (!hasPermission) {
          logger.warn(`Permission denied: ${req.user.username} missing ${permission}`);
          res.status(403).json({
            success: false,
            message: 'You do not have all required permissions',
            missingPermission: permission
          });
          return;
        }
      }

      next();
    } catch (error) {
      logger.error('Permission check error:', error);
      res.status(500).json({
        success: false,
        message: 'Permission check failed'
      });
    }
  };
}

/**
 * Optional authentication (doesn't fail if no token)
 */
export async function optionalAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (token) {
      try {
        const decoded = verifyAccessToken(token);
        const userResult = await query(
          'SELECT id, email, username, role_id FROM users WHERE id = $1 AND is_active = true',
          [decoded.userId]
        );

        if (userResult.rows.length > 0) {
          const user = userResult.rows[0];
          req.user = {
            id: user.id,
            email: user.email,
            username: user.username,
            roleId: user.role_id
          };
        }
      } catch (error) {
        // Silently fail for optional auth
        logger.debug('Optional auth failed:', error);
      }
    }

    next();
  } catch (error) {
    logger.error('Optional authentication error:', error);
    next();
  }
}

export default {
  authenticate,
  requirePermission,
  requireAnyPermission,
  requireAllPermissions,
  optionalAuth
};
