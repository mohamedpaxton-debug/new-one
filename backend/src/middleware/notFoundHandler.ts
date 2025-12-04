import { Request, Response } from 'express';

/**
 * 404 Not Found handler
 */
export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.originalUrl,
    method: req.method,
    suggestion: 'Please check the API documentation for available endpoints'
  });
}

export default notFoundHandler;
