import { prisma } from '../utils/database.js';
import { validateStockPayload, validateTradePayload } from '../validators/stockValidator.js';
import { createHttpError } from '../utils/httpErrors.js';
import { getUserOrThrow } from '../services/userService.js';
import { handleApiError } from '../utils/apiResponseHelper.js';
import {
  normalizeTicker,
  formatDate,
  parseQuantity,
  serializeStock
} from './stockUtils.js';


// Composite key shape Prisma expects for the userId+ticker unique index.
const holdingKey = (userId, ticker) => ({ userId_ticker: { userId, ticker } });

// Composite key shape Prisma expects for the ticker+date unique index.
const priceKey = (ticker, date) => ({ ticker_date: { ticker, date } });

const getHoldingsWithPricing = async (userId, simDate) => {
  const holdings = await prisma.holding.findMany({
    where: { userId },
    orderBy: { ticker: 'asc' },
  });

  const tickers = holdings.map((holding) => holding.ticker);

  // Priced as of the user's own simDate, not "today" — two users at
  // different points in the simulation see different valuations for
  // the exact same holding.
  const prices = tickers.length > 0
    ? await prisma.priceHistory.findMany({
      where: { ticker: { in: tickers }, date: simDate },
    })
    : [];

  const priceByTicker = new Map(prices.map((row) => [row.ticker, row.close]));

  return holdings.map((holding) => {
    const currentPrice = priceByTicker.get(holding.ticker) ?? holding.averagePrice;
    const marketValue = currentPrice * holding.quantity;
    const costBasis = holding.averagePrice * holding.quantity;

    return {
      ...holding,
      currentPrice,
      marketValue,
      unrealizedPnl: marketValue - costBasis,
    };
  });
};

const buildPortfolio = async (userId) => {
  const user = await getUserOrThrow(prisma, userId);
  const holdings = await getHoldingsWithPricing(userId, user.simDate);
  const holdingsValue = holdings.reduce((sum, holding) => sum + holding.marketValue, 0);

  return {
    user: {
      id: user.id,
      username: user.username,
      cashBalance: user.cashBalance,
      simDate: user.simDate,
    },
    holdings,
    totals: {
      cashBalance: user.cashBalance,
      holdingsValue,
      netWorth: user.cashBalance + holdingsValue,
      positions: holdings.length,
    },
  };
};

// Add or update a stock's roster entry (name/sector/latest price
// snapshot) — separate from PriceHistory, which the backfill script
// owns. Writes every field the payload validates (price/high/low/
// volume/delta are required columns with no default, so a partial
// write would fail on create or silently go stale on update).
export const createOrUpdateStock = async (req, res) => {
  const { valid, errors } = validateStockPayload(req.body);

  if (!valid) {
    return res.status(400).json({ error: 'Invalid stock payload', details: errors });
  }

  try {
    const ticker = normalizeTicker(req.body.ticker);
    const { name, sector } = req.body;
    const price = Number(req.body.price);
    const high = Number(req.body.high);
    const low = Number(req.body.low);
    // Stock.volume is a SQL Server bigint column, same as PriceHistory.volume —
    // Prisma requires an actual BigInt here, not a plain number.
    const volume = BigInt(Math.round(Number(req.body.volume)));
    const delta = Number(req.body.delta);

    const stock = await prisma.stock.upsert({
      where: { ticker },
      update: { name, sector, price, high, low, volume, delta },
      create: { ticker, name, sector, price, high, low, volume, delta },
    });

    // stock.volume comes back as a BigInt — res.json() can't serialize
    // that on its own, so it goes through the same helper getAllStocks uses.
    res.json(serializeStock(stock));
  } catch (error) {
    handleApiError(res, error, 'Failed to create or update stock');
  }
};

// Get user's portfolio holdings and summary
export const getPortfolio = async (req, res) => {
  try {
    const userId = req.userId;
    const portfolio = await buildPortfolio(userId);
    res.json(portfolio);
  } catch (error) {
    handleApiError(res, error, 'Failed to get portfolio');
  }
};

// Execute a trade (BUY or SELL)
const executeTrade = async (side, req, res) => {
  const { valid, errors } = validateTradePayload(req.body);

  if (!valid) {
    return res.status(400).json({ error: 'Invalid trade payload', details: errors });
  }

  const userId = req.userId;
  const ticker = normalizeTicker(req.body.ticker);
  const quantity = parseQuantity(req.body.quantity);

  try {
    const result = await prisma.$transaction(async (client) => {
      const user = await getUserOrThrow(client, userId);
      const priceRow = await client.priceHistory.findUnique({ where: priceKey(ticker, user.simDate) });

      if (!priceRow) {
        throw createHttpError(404, `No price data for ${ticker} on ${formatDate(user.simDate)}`);
      }

      const tradeArgs = { userId, ticker, quantity, user, tradePrice: priceRow.close };
      return side === 'BUY' ? executeBuy(client, tradeArgs) : executeSell(client, tradeArgs);
    });

    res.status(201).json({
      message: side === 'BUY' ? 'Buy order executed' : 'Sell order executed',
      ...result,
    });
  } catch (error) {
    const status = error.status || 500;
    const message = status === 500 ? 'Failed to execute trade' : error.message;
    console.error(`Failed to execute ${side.toLowerCase()} order:`, error);
    res.status(status).json({ error: message });
  }
};

const executeBuy = async (client, { userId, ticker, quantity, user, tradePrice }) => {
  const tradeTotal = tradePrice * quantity;

  if (user.cashBalance < tradeTotal) {
    throw createHttpError(400, 'Insufficient cash balance for this buy order');
  }

  const existingHolding = await client.holding.findUnique({ where: holdingKey(userId, ticker) });

  const holding = existingHolding
    ? await client.holding.update({
      where: holdingKey(userId, ticker),
      data: {
        quantity: existingHolding.quantity + quantity,
        averagePrice:
          ((existingHolding.averagePrice * existingHolding.quantity) + tradeTotal) /
          (existingHolding.quantity + quantity),
      },
    })
    : await client.holding.create({
      data: { userId, ticker, quantity, averagePrice: tradePrice },
    });

  const updatedUser = await client.user.update({
    where: { id: userId },
    data: { cashBalance: { decrement: tradeTotal } },
  });

  const transaction = await client.transaction.create({
    data: { userId, ticker, side: 'BUY', quantity, price: tradePrice, total: tradeTotal },
  });

  return { user: updatedUser, holding, transaction, tradePrice, tradeTotal };
};

// Handles the sell side of a trade. Same transactional-client assumption as executeBuy.
const executeSell = async (client, { userId, ticker, quantity, tradePrice }) => {
  const tradeTotal = tradePrice * quantity;

  const existingHolding = await client.holding.findUnique({ where: holdingKey(userId, ticker) });

  if (!existingHolding || existingHolding.quantity < quantity) {
    throw createHttpError(400, 'You do not own enough shares to complete this sell order');
  }

  const remainingQuantity = existingHolding.quantity - quantity;
  const realizedPnl = (tradePrice - existingHolding.averagePrice) * quantity;

  const holding = remainingQuantity === 0
    ? await client.holding.delete({ where: holdingKey(userId, ticker) }).then(() => null)
    : await client.holding.update({
      where: holdingKey(userId, ticker),
      data: { quantity: remainingQuantity },
    });

  const updatedUser = await client.user.update({
    where: { id: userId },
    data: { cashBalance: { increment: tradeTotal } },
  });

  const transaction = await client.transaction.create({
    data: { userId, ticker, side: 'SELL', quantity, price: tradePrice, total: tradeTotal, realizedPnl },
  });

  return { user: updatedUser, holding, transaction, tradePrice, tradeTotal, realizedPnl };
};

export const buyTrade = async (req, res) => executeTrade('BUY', req, res);
export const sellTrade = async (req, res) => executeTrade('SELL', req, res);

export default {
  createOrUpdateStock,
  getPortfolio,
  buyTrade,
  sellTrade
};