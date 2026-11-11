/** The authenticated user's watchlist, priced at their simDate like the stock list. */
import { marketDateFor } from '../services/pricingService.js';
import { addToWatchlist, listWatchlist, removeFromWatchlist } from '../services/watchlistService.js';

export const getWatchlist = async (req, res) => {
  res.json(await listWatchlist(req.userId, await marketDateFor(req.userId)));
};

export const addTicker = async (req, res) => {
  res.status(201).json({ ticker: await addToWatchlist(req.userId, req.body.ticker) });
};

export const removeTicker = async (req, res) => {
  res.json({ ticker: await removeFromWatchlist(req.userId, req.params.ticker) });
};
