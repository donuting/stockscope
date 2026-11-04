/** /api/auth: registration, login, and current-user lookup. */
import express from 'express';
import { registerUser, loginUser, getCurrentUser } from '../controllers/authController.js';
import { validateRegisterPayload, validateLoginPayload } from '../validators/authValidator.js';
import { loginLimiter, registerAttemptLimiter, registrationLimiter } from '../middleware/rateLimiters.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validate.js';

const router = express.Router();

router.post(
  '/register',
  registerAttemptLimiter,
  registrationLimiter,
  validateBody(validateRegisterPayload, 'Invalid registration payload'),
  registerUser
);
router.post('/login', loginLimiter, validateBody(validateLoginPayload, 'Invalid login payload'), loginUser);
router.get('/me', authenticate, getCurrentUser);

export default router;
