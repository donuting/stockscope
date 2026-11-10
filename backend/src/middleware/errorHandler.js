/**
 * Central error handling. Express 5 forwards rejected async handlers here, so
 * controllers just throw. A 4xx was raised deliberately and its message is for
 * the client; anything else gets a generic message and goes to the log.
 */
import { config } from '../config/env.js';

const DATABASE_UNAVAILABLE = { status: 503, message: 'The database is waking up. Please try again in a moment.' };

// Unreachable, timed out, starting up, or out of connections: Prisma's codes, the socket
// codes the pg driver passes through, and Postgres's own. A sleeping database is routine.
const UNAVAILABLE_CODES = ['P1001', 'P1002', 'P1008', 'P1017', 'P2024', 'P2028', 'P2037'];
const UNAVAILABLE_DRIVER_CODES = ['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', '57P01', '57P03', '53300'];

const DATABASE_ERRORS = {
  P2002: { status: 409, message: 'That value is already taken' },
  P2025: { status: 404, message: 'Record not found' },
  P2034: { status: 409, message: 'Another request changed this data at the same time. Please try again.' },
  ...Object.fromEntries([...UNAVAILABLE_CODES, ...UNAVAILABLE_DRIVER_CODES].map((code) => [code, DATABASE_UNAVAILABLE])),
};

const isHttpErrorStatus = (status) => Number.isInteger(status) && status >= 400 && status < 600;

export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
}

// Express identifies error middleware by its four-argument signature.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const databaseError = DATABASE_ERRORS[err?.code];
  const status = isHttpErrorStatus(err?.status) ? err.status : databaseError?.status ?? 500;
  const isExpected = status < 500 || Boolean(databaseError);

  if (!isExpected) console.error(`[${req.method} ${req.originalUrl}]`, err);

  res.status(status).json({
    error: isExpected ? databaseError?.message || err.message || 'Bad request' : 'Internal server error',
    ...(err?.details?.length > 0 && { details: err.details }),
    ...(config.exposeErrorStacks && !isExpected && { stack: err?.stack }),
  });
}
