import express from 'express';
import stockQueryController from '../controllers/stockQueryController.js';
import stockTransactionController from '../controllers/stockTransactionController.js';

const router = express.Router();

// GET /api/stocks/market-movers - Combined gainers+losers over the recent window (public)
router.get('/market-movers', stockQueryController.getMarketMovers);

// GET /api/stocks/:ticker/analysis - Returns, 52-week range, and current stats for one ticker (public)
router.get('/:ticker/analysis', stockQueryController.getStockAnalysis);

// GET /api/stocks/:ticker/history - Daily close series for a ticker over a range (public)
router.get('/:ticker/history', stockQueryController.getStockHistory);

// GET /api/stocks - Fetch all stocks
router.get('/', stockQueryController.getAllStocks);

// POST /api/stocks - Add or update a stock record
router.post('/', stockTransactionController.createOrUpdateStock);

export default router;