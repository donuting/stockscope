/** POST /api/trade/buy and /api/trade/sell: same shape, differing only by side. */
import { executeTrade, TRADE_SIDES } from '../services/tradeService.js';
import { normalizeTicker, toWholeNumber } from '../utils/stocks.js';

const handleTrade = (side, message) => async (req, res) => {
  const result = await executeTrade(side, {
    userId: req.userId,
    ticker: normalizeTicker(req.body.ticker),
    quantity: toWholeNumber(req.body.quantity),
    expectedSimDate: req.body.simDate,
  });

  res.status(201).json({ message, ...result });
};

export const buyTrade = handleTrade(TRADE_SIDES.BUY, 'Buy order executed');
export const sellTrade = handleTrade(TRADE_SIDES.SELL, 'Sell order executed');
