import express from 'express';
import { registerUser, loginUser, getCurrentUser } from '../controllers/authController.js';
import { registrationLimiter } from '../middleware/rateLimiters.js';
import { authenticate } from '../middleware/authenticate.js';

const router = express.Router();

// POST /api/auth/register - Create a new account (max 1 per IP per 24h)
router.post('/register', registrationLimiter, registerUser);

// POST /api/auth/login - Exchange credentials for a JWT
router.post('/login', loginUser);

// GET /api/auth/me - Re-fetch the authoritative current user (incl. simDate)
// for whatever token is presented. Used by the frontend on mount so a tab
// with a stale cached session re-syncs instead of trusting it indefinitely.
router.get('/me', authenticate, getCurrentUser);

export default router;
