/** /api/portfolio: the authenticated user's holdings and net worth. */
import express from 'express';
import { getPortfolio } from '../controllers/portfolioController.js';
import { authenticate } from '../middleware/authenticate.js';

const router = express.Router();

router.get('/', authenticate, getPortfolio);

export default router;
