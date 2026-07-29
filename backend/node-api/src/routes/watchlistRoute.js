import express from 'express';
import watchlistController from '../controllers/watchlistController.js';
import { authenticate } from '../middleware/authenticate.js';

const router = express.Router();

// GET /api/watchlist - Fetch the authenticated user's watchlist with current prices
router.get('/', authenticate, watchlistController.getWatchlist);

// POST /api/watchlist - Add a ticker (body: { ticker })
router.post('/', authenticate, watchlistController.addToWatchlist);

// DELETE /api/watchlist/:ticker - Remove a ticker
router.delete('/:ticker', authenticate, watchlistController.removeFromWatchlist);

export default router;
