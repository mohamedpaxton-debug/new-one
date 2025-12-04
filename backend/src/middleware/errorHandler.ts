import { Request, Response, NextFunction } from 'express';
import { logger, logError } from '../utils/logger';

export interface ApiError extends Error {
  statusCode?: number;
  isOperational?: boolean;
  details?: any;
}

/**
 * Custom error class for API errors
 */
export class AppError extends Error implements ApiError {
  statusCode: number;
  isOperational: boolean;
  details?: any;

  constructor(message: string, statusCode: number = 500, details?: any) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Error handler middleware
 */
export function errorHandler(
  err: ApiError,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';

  // Log error
  if (statusCode >= 500) {
    logError(err, {
      method: req.method,
      url: req.url,
      ip: req.ip,
      userId: req.user?.id
    });
  } else {
    logger.warn(`Client error: ${message}`, {
      method: req.method,
      url: req.url,
      statusCode,
      userId: req.user?.id
    });
  }

  // Send error response
  res.status(statusCode).json({
    success: false,
    message,
    ...(err.details && { details: err.details }),
    ...(process.env.NODE_ENV === 'development' && {
      stack: err.stack,
      error: err
    })
  });
}

/**
 * Async error wrapper
 */
export function asyncHandler(fn: Function) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Create error responses for common scenarios
 */
export const errors = {
  notFound: (resource: string = 'Resource') => 
    new AppError(`${resource} not found`, 404),
  
  unauthorized: (message: string = 'Unauthorized access') => 
    new AppError(message, 401),
  
  forbidden: (message: string = 'Access forbidden') => 
    new AppError(message, 403),
  
  badRequest: (message: string, details?: any) => 
    new AppError(message, 400, details),
  
  conflict: (message: string) => 
    new AppError(message, 409),
  
  validation: (errors: any) => 
    new AppError('Validation failed', 422, errors),
  
  internal: (message: string = 'Internal server error') => 
    new AppError(message, 500),
  
  tooManyRequests: (message: string = 'Too many requests') => 
    new AppError(message, 429),
};

export default errorHandler;
