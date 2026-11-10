/**
 * Trade execution. Each trade is one database transaction, so it can't half-apply.
 *
 * Both sides check and write with a single guarded UPDATE (`updateMany` with the
 * condition in its WHERE), never a read followed by a write. Reads don't block each
 * other, so two concurrent orders could see the same balance, and read-then-write
 * paid out twice for one set of shares. An UPDATE locks the latest row, so the
 * second order waits, then re-checks the condition against the committed value.
 *
 * Both sides also touch the user row first. That lock serializes the rest of the
 * transaction per account, and the shared order (user, then holding) prevents deadlocks.
 */
import { prisma } from '../utils/database.js';
import { badRequest, conflictOnUniqueViolation, notFound } from '../utils/httpErrors.js';
import { getUserOrThrow } from './userService.js';
import { toPublicUser } from '../utils/serializeUser.js';
import { toDateOnlyString } from '../utils/dates.js';

export const TRADE_SIDES = { BUY: 'BUY', SELL: 'SELL' };

const holdingKey = (userId, ticker) => ({ userId_ticker: { userId, ticker } });

async function executeBuy(client, { userId, ticker, quantity, tradePrice, tradeTotal }) {
  const debit = await client.user.updateMany({
    where: { id: userId, cashBalance: { gte: tradeTotal } },
    data: { cashBalance: { decrement: tradeTotal } },
  });
  if (debit.count === 0) throw badRequest('Insufficient cash balance for this buy order');

  const existing = await client.holding.findUnique({ where: holdingKey(userId, ticker) });
  const holding = existing
    ? await client.holding.update({
        where: holdingKey(userId, ticker),
        data: {
          quantity: existing.quantity + quantity,
          averagePrice: (existing.averagePrice * existing.quantity + tradeTotal) / (existing.quantity + quantity),
        },
      })
    : await client.holding.create({ data: { userId, ticker, quantity, averagePrice: tradePrice } });

  const user = await getUserOrThrow(client, userId);
  const transaction = await client.transaction.create({
    data: { userId, ticker, side: TRADE_SIDES.BUY, quantity, price: tradePrice, total: tradeTotal },
  });

  return { user, holding, transaction, tradePrice, tradeTotal };
}

async function executeSell(client, { userId, ticker, quantity, tradePrice, tradeTotal }) {
  // Credited before the share check to keep the lock order; a failed check rolls it back.
  const user = await client.user.update({
    where: { id: userId },
    data: { cashBalance: { increment: tradeTotal } },
  });

  const existing = await client.holding.findUnique({ where: holdingKey(userId, ticker) });
  const removal = await client.holding.updateMany({
    where: { userId, ticker, quantity: { gte: quantity } },
    data: { quantity: { decrement: quantity } },
  });
  if (!existing || removal.count === 0) throw badRequest('You do not own enough shares to complete this sell order');

  // A sold-out position loses its row; the ledger keeps the history.
  await client.holding.deleteMany({ where: { userId, ticker, quantity: 0 } });
  const holding = await client.holding.findUnique({ where: holdingKey(userId, ticker) });

  const realizedPnl = (tradePrice - existing.averagePrice) * quantity;
  const transaction = await client.transaction.create({
    data: { userId, ticker, side: TRADE_SIDES.SELL, quantity, price: tradePrice, total: tradeTotal, realizedPnl },
  });

  return { user, holding, transaction, tradePrice, tradeTotal, realizedPnl };
}

const EXECUTORS = { [TRADE_SIDES.BUY]: executeBuy, [TRADE_SIDES.SELL]: executeSell };

/** Fills at the close on the user's simDate. With no row for that exact date, the trade is rejected. */
export async function executeTrade(side, { userId, ticker, quantity }) {
  const result = await prisma
    .$transaction(async (client) => {
      const { simDate } = await getUserOrThrow(client, userId);
      const priceRow = await client.priceHistory.findUnique({ where: { ticker_date: { ticker, date: simDate } } });
      if (!priceRow) throw notFound(`No price data for ${ticker} on ${toDateOnlyString(simDate)}`);

      const tradePrice = priceRow.close;
      return EXECUTORS[side](client, { userId, ticker, quantity, tradePrice, tradeTotal: tradePrice * quantity });
    })
    .catch(conflictOnUniqueViolation('Another order for this stock is still processing. Please try again.'));

  // The raw row includes passwordHash.
  return { ...result, user: toPublicUser(result.user) };
}
