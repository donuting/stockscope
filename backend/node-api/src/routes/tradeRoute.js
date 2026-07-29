import express from 'express';
import stockTransactionController from '../controllers/stockTransactionController.js';
import { authenticate } from '../middleware/authenticate.js';
import { tradeLimiter } from '../middleware/rateLimiters.js';

const router = express.Router();

// POST /api/trade/buy - Execute a buy order for the authenticated user
router.post('/buy', authenticate, tradeLimiter, stockTransactionController.buyTrade);

// POST /api/trade/sell - Execute a sell order for the authenticated user
router.post('/sell', authenticate, tradeLimiter, stockTransactionController.sellTrade);

export default router;