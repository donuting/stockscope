import express from 'express';
import { registerUser, loginUser } from '../controllers/authController.js';
import { registrationLimiter } from '../middleware/rateLimiters.js';

const router = express.Router();

// POST /api/auth/register - Create a new account (max 1 per IP per 24h)
router.post('/register', registrationLimiter, registerUser);

// POST /api/auth/login - Exchange credentials for a JWT
router.post('/login', loginUser);

export default router;
