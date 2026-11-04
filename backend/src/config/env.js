/** Every process.env read lives here and is validated once, at startup. */
import 'dotenv/config';

const DEFAULT_PORT = 8080; // matches the frontend's fallback API URL
const DEFAULT_CORS_ORIGINS = 'http://localhost:5173,http://localhost:3000';
const MIN_JWT_SECRET_LENGTH = 32;

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}. See .env.example.`);
  return value;
}

/**
 * Express's `trust proxy`, which decides req.ip and so every per-IP rate limit.
 * Behind a proxy it must be the hop count, or all visitors share one bucket. It
 * must not be `true`, which lets clients pick their own IP via X-Forwarded-For.
 */
function parseTrustProxy(raw) {
  if (!raw) return false;
  if (/^\d+$/.test(raw)) return Number(raw);
  if (raw !== 'true') return raw; // Express also accepts subnet names and CIDR lists
  console.warn('TRUST_PROXY=true lets clients bypass rate limits. Set it to the number of proxies.');
  return true;
}

const jwtSecret = required('JWT_SECRET');
const isProduction = process.env.NODE_ENV === 'production';

// Warnings rather than failures, so a deploy that predates these checks still boots.
if (jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
  console.warn(`JWT_SECRET should be at least ${MIN_JWT_SECRET_LENGTH} characters; a short one can be brute-forced.`);
}
if (isProduction && !process.env.CORS_ORIGINS) {
  console.warn('CORS_ORIGINS is unset, so browsers on your deployed frontend will be refused.');
}

export const config = {
  port: Number(process.env.PORT || DEFAULT_PORT),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret,
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  corsOrigins: (process.env.CORS_ORIGINS || DEFAULT_CORS_ORIGINS)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  adminApiKey: process.env.ADMIN_API_KEY || null,
  // Opt-in, so a deploy that forgets NODE_ENV doesn't ship stack traces.
  exposeErrorStacks: process.env.NODE_ENV === 'development',
};
