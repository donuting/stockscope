import jwt from 'jsonwebtoken';

// Verifies the Bearer token and attaches the authenticated user's id
// to req.userId. Applied to every route that reads or mutates
// per-user data (portfolio, trade, simulator, watchlist).
export function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Missing or malformed Authorization header' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = payload.userId;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}
