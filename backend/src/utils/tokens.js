/** Session tokens: the only place that signs or verifies a JWT. */
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

const ALGORITHM = 'HS256';
// Tokens are stateless, so expiry is the only limit on how long a stolen one works.
const TOKEN_EXPIRY = '7d';

export const signToken = (user) =>
  jwt.sign({ userId: user.id }, config.jwtSecret, { algorithm: ALGORITHM, expiresIn: TOKEN_EXPIRY });

/** Returns the token's user id, or null if it's invalid, expired, or doesn't hold a real id. */
export function verifyToken(token) {
  try {
    const { userId } = jwt.verify(token, config.jwtSecret, { algorithms: [ALGORITHM] });
    return Number.isSafeInteger(userId) && userId > 0 ? userId : null;
  } catch {
    return null;
  }
}
