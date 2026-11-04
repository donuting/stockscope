/**
 * Central error handling. Express 5 forwards rejected async handlers here, so
 * controllers just throw. A 4xx was raised deliberately and its message is for
 * the client; anything else gets a generic message and goes to the log.
 */
import { config } from '../config/env.js';

const PRISMA_ERRORS = {
  P2002: { status: 409, message: 'That value is already taken' },
  P2025: { status: 404, message: 'Record not found' },
  P2034: { status: 409, message: 'Another request changed this data at the same time. Please try again.' },
};

const isHttpErrorStatus = (status) => Number.isInteger(status) && status >= 400 && status < 600;

export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
}

// Express identifies error middleware by its four-argument signature.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const prismaError = PRISMA_ERRORS[err?.code];
  const status = isHttpErrorStatus(err?.status) ? err.status : prismaError?.status ?? 500;
  const isClientError = status < 500;

  if (!isClientError) console.error(`[${req.method} ${req.originalUrl}]`, err);

  res.status(status).json({
    error: isClientError ? prismaError?.message || err.message || 'Bad request' : 'Internal server error',
    ...(err?.details?.length > 0 && { details: err.details }),
    ...(config.exposeErrorStacks && !isClientError && { stack: err?.stack }),
  });
}
