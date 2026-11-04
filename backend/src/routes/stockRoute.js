/** /api/stocks: public market data, plus one admin write. */
import express from 'express';
import {
  getAllStocks,
  getMarketMovers,
  getStockAnalysis,
  getStockHistory,
} from '../controllers/stockQueryController.js';
import { createOrUpdateStock } from '../controllers/stockAdminController.js';
import { validateStockPayload } from '../validators/stockValidator.js';
import { requireAdminKey } from '../middleware/requireAdminKey.js';
import { validateBody } from '../middleware/validate.js';

const router = express.Router();

// '/market-movers' must stay above the ':ticker' patterns, or it would match as a ticker.
router.get('/market-movers', getMarketMovers);
router.get('/:ticker/analysis', getStockAnalysis);
router.get('/:ticker/history', getStockHistory);
router.get('/', getAllStocks);
router.post('/', requireAdminKey, validateBody(validateStockPayload, 'Invalid stock payload'), createOrUpdateStock);

export default router;
