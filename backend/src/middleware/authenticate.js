/** Verifies the Bearer token and sets req.userId, the only source of identity downstream. */
import { verifyToken } from '../utils/tokens.js';
import { unauthorized } from '../utils/httpErrors.js';

export function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return next(unauthorized('Missing or malformed Authorization header'));

  const userId = verifyToken(token);
  if (userId === null) return next(unauthorized('Invalid or expired token'));

  req.userId = userId;
  next();
}

/**
 * For public routes that answer differently when logged in. A token that is sent must
 * still be valid, so an expired session gets a 401 instead of quietly reading as a guest.
 */
export const authenticateIfPresent = (req, res, next) =>
  req.headers.authorization ? authenticate(req, res, next) : next();
