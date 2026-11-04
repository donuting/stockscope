/** Verifies the Bearer token and sets req.userId, the only source of identity downstream. */
import { verifyToken } from '../utils/tokens.js';
import { createHttpError } from '../utils/httpErrors.js';

export function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(createHttpError(401, 'Missing or malformed Authorization header'));
  }

  const userId = verifyToken(token);
  if (userId === null) return next(createHttpError(401, 'Invalid or expired token'));

  req.userId = userId;
  next();
}
