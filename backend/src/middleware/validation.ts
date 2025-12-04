import { Request, Response, NextFunction } from 'express';
import { validationResult, ValidationChain } from 'express-validator';
import { AppError } from './errorHandler';

/**
 * Validate request using express-validator
 */
export function validate(validations: ValidationChain[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Run all validations
    await Promise.all(validations.map(validation => validation.run(req)));

    // Check for validation errors
    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    // Format errors
    const extractedErrors: any[] = [];
    errors.array().forEach(err => {
      if ('path' in err) {
        extractedErrors.push({
          field: err.path,
          message: err.msg,
          value: err.value
        });
      }
    });

    // Return validation error
    throw new AppError('Validation failed', 422, { errors: extractedErrors });
  };
}

/**
 * Sanitize request body by removing undefined/null values
 */
export function sanitizeBody(req: Request, res: Response, next: NextFunction) {
  if (req.body && typeof req.body === 'object') {
    Object.keys(req.body).forEach(key => {
      if (req.body[key] === undefined || req.body[key] === null) {
        delete req.body[key];
      }
    });
  }
  next();
}

/**
 * Trim string values in request body
 */
export function trimStrings(req: Request, res: Response, next: NextFunction) {
  if (req.body && typeof req.body === 'object') {
    Object.keys(req.body).forEach(key => {
      if (typeof req.body[key] === 'string') {
        req.body[key] = req.body[key].trim();
      }
    });
  }
  next();
}

export default {
  validate,
  sanitizeBody,
  trimStrings
};
