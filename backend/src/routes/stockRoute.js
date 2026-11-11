/** /api/stocks: public market data, priced for the caller when a token is sent, plus one admin write. */
import express from 'express';
import { createOrUpdateStock, getAnalysis, getHistory, getMovers, getStocks } from '../controllers/stockController.js';
import { validateStockPayload } from '../validators/stockValidator.js';
import { authenticateIfPresent } from '../middleware/authenticate.js';
import { requireAdminKey } from '../middleware/requireAdminKey.js';
import { validateBody } from '../middleware/validate.js';

const router = express.Router();

router.use(authenticateIfPresent);
// '/market-movers' must stay above the ':ticker' patterns, or it would match as a ticker.
router.get('/market-movers', getMovers);
router.get('/:ticker/analysis', getAnalysis);
router.get('/:ticker/history', getHistory);
router.get('/', getStocks);
router.post('/', requireAdminKey, validateBody(validateStockPayload, 'Invalid stock payload'), createOrUpdateStock);

export default router;
