/**
 * Rate limits, deliberately blunt: there's no real money here, so the goal is to
 * stop scripts, not model an exchange. Counters are in memory, so they reset on
 * restart and are per instance. Per-IP limits need TRUST_PROXY behind a proxy.
 */
import rateLimit from 'express-rate-limit';

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const DAY_MS = 24 * 60 * MINUTE_MS;

const API_REQUESTS_PER_MINUTE = 300;
const REGISTER_ATTEMPTS = 20;
const REGISTER_ATTEMPT_WINDOW_MS = 15 * MINUTE_MS;
const ACCOUNTS_PER_DAY = 1;
const FAILED_LOGIN_WINDOW_MS = 15 * MINUTE_MS;
const FAILED_LOGINS_PER_IP = 10;
const FAILED_LOGINS_PER_ACCOUNT = 20;
const TRADES_PER_SECOND = 1;

const limiter = (windowMs, limit, error, options) =>
  rateLimit({ windowMs, limit, message: { error }, standardHeaders: true, legacyHeaders: false, ...options });

// Backstop for the expensive public reads and for anything without its own limit.
export const apiLimiter = limiter(MINUTE_MS, API_REQUESTS_PER_MINUTE, 'Too many requests. Please slow down.');

// Every attempt hashes a password, so failures need a cap of their own.
export const registerAttemptLimiter = limiter(
  REGISTER_ATTEMPT_WINDOW_MS,
  REGISTER_ATTEMPTS,
  'Too many registration attempts. Please try again later.'
);

// Only a request that actually creates an account counts, so a typo doesn't lock anyone out for a day.
export const registrationLimiter = limiter(
  DAY_MS,
  ACCOUNTS_PER_DAY,
  'You can only create one account every 24 hours.',
  { skipFailedRequests: true }
);

export const loginLimiter = limiter(
  FAILED_LOGIN_WINDOW_MS,
  FAILED_LOGINS_PER_IP,
  'Too many failed login attempts. Try again in 15 minutes.',
  { skipSuccessfulRequests: true }
);

// Keyed by the username being guessed, so one account can't be attacked from many IPs.
// Runs after validation, which guarantees the username is a string.
export const accountLoginLimiter = limiter(
  FAILED_LOGIN_WINDOW_MS,
  FAILED_LOGINS_PER_ACCOUNT,
  'Too many failed login attempts for this account. Try again in 15 minutes.',
  { skipSuccessfulRequests: true, keyGenerator: (req) => req.body.username.trim().toLowerCase() }
);

// Keyed by account (authenticate runs first), so users behind one IP don't share
// a budget and one account can't get around it by using several IPs.
export const tradeLimiter = limiter(
  SECOND_MS,
  TRADES_PER_SECOND,
  'Too many requests. Trades are limited to 1 per second.',
  { keyGenerator: (req) => String(req.userId) }
);
