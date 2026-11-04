/** /api/trade: buy and sell orders. authenticate must run first, since the limiter keys on the user. */
import express from 'express';
import { buyTrade, sellTrade } from '../controllers/tradeController.js';
import { validateTradePayload } from '../validators/stockValidator.js';
import { authenticate } from '../middleware/authenticate.js';
import { tradeLimiter } from '../middleware/rateLimiters.js';
import { validateBody } from '../middleware/validate.js';

const router = express.Router();
const tradeMiddleware = [authenticate, tradeLimiter, validateBody(validateTradePayload, 'Invalid trade payload')];

router.post('/buy', tradeMiddleware, buyTrade);
router.post('/sell', tradeMiddleware, sellTrade);

export default router;
