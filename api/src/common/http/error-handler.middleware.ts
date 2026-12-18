import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { Logger } from '../../config/logger.js';
import { AppError } from '../errors/app.error.js';
import { HttpStatus } from './http-status.enum.js';

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(HttpStatus.NotFound).json({ error: { code: 'route_not_found', message: 'Route not found' } });
};

export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, req, res, _next) => {
    if (error instanceof AppError) {
      res.status(error.status).json({ error: { code: error.code, message: error.message } });
      return;
    }
    logger.error({ error, method: req.method, path: req.path }, '[ErrorHandler] unhandled request error');
    res
      .status(HttpStatus.InternalServerError)
      .json({ error: { code: 'internal_error', message: 'Internal server error' } });
  };
}
