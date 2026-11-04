/** /api/watchlist: the authenticated user's watched tickers. */
import express from 'express';
import { getWatchlist, addToWatchlist, removeFromWatchlist } from '../controllers/watchlistController.js';
import { validateWatchlistPayload } from '../validators/stockValidator.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validate.js';

const router = express.Router();

router.use(authenticate);
router.get('/', getWatchlist);
router.post('/', validateBody(validateWatchlistPayload, 'Invalid watchlist payload'), addToWatchlist);
router.delete('/:ticker', removeFromWatchlist);

export default router;
