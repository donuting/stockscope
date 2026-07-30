import rateLimit from 'express-rate-limit';

export const registrationLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 24 hours
  max: 1,
  message: { error: 'You can only create one account every 24 hours.' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const tradeLimiter = rateLimit({
  windowMs: 1000, // 1 second
  max: 1,
  message: { error: 'Too many requests. Trades are limited to 1 per second.' },
  standardHeaders: true,
  legacyHeaders: false,
});
