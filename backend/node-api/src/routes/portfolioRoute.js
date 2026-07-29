import express from 'express';
import stockTransactionController from '../controllers/stockTransactionController.js';
import { authenticate } from '../middleware/authenticate.js';

const router = express.Router();

// GET /api/portfolio - Load the authenticated user's portfolio and net worth
router.get('/', authenticate, stockTransactionController.getPortfolio);

export default router;