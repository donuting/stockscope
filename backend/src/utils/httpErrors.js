/**
 * Errors the client should see: the central handler returns a 4xx's message as is.
 * Let anything unexpected propagate instead, and it becomes a generic 500.
 */
const UNIQUE_VIOLATION = 'P2002';

export function createHttpError(status, message, details) {
  return Object.assign(new Error(message), { status, details });
}

export const badRequest = (message) => createHttpError(400, message);
export const unauthorized = (message) => createHttpError(401, message);
export const notFound = (message) => createHttpError(404, message);
export const conflict = (message) => createHttpError(409, message);
export const tooManyRequests = (message) => createHttpError(429, message);

/** For `.catch()` on a write: turns a unique-index collision into a 409 with this message. */
export const conflictOnUniqueViolation = (message) => (error) => {
  throw error?.code === UNIQUE_VIOLATION ? conflict(message) : error;
};
