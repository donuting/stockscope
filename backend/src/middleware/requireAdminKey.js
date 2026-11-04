/**
 * Guards the stock-roster write endpoint with a shared secret sent as X-Admin-Key.
 * Fails closed: with no ADMIN_API_KEY set, the route behaves as if it doesn't exist.
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import { config } from '../config/env.js';
import { createHttpError } from '../utils/httpErrors.js';

// Hashed first because timingSafeEqual needs equal lengths, which also hides the key's length.
const digest = (value) => createHash('sha256').update(value, 'utf8').digest();

export function requireAdminKey(req, res, next) {
  if (!config.adminApiKey) return next('route');

  const isValid = timingSafeEqual(digest(req.get('X-Admin-Key') || ''), digest(config.adminApiKey));
  next(isValid ? undefined : createHttpError(401, 'Missing or invalid admin key'));
}
