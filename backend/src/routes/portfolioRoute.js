/** /api/portfolio: the authenticated user's holdings, net worth, and trade history. */
import express from 'express';
import { getPortfolio, getTransactions } from '../controllers/portfolioController.js';
import { authenticate } from '../middleware/authenticate.js';

const router = express.Router();

router.use(authenticate);
router.get('/', getPortfolio);
router.get('/transactions', getTransactions);

export default router;
