/**
 * Trade execution. Each trade is one database transaction that begins by locking the
 * account's row, so a trade can't half-apply and nothing else can move that account's
 * cash, shares or simDate while it runs. Two orders sent at once fill one after the other.
 */
import { prisma } from '../utils/database.js';
import { badRequest, conflict, notFound } from '../utils/httpErrors.js';
import { lockUserOrThrow } from './userService.js';
import { toPublicUser } from '../utils/serializers.js';
import { toDateOnlyString } from '../utils/dates.js';
import { roundToCents } from '../utils/money.js';

export const TRADE_SIDES = { BUY: 'BUY', SELL: 'SELL' };

const holdingKey = (userId, ticker) => ({ userId_ticker: { userId, ticker } });

async function executeBuy(client, { userId, ticker, quantity, tradePrice, tradeTotal }) {
  // Checked and debited in one statement, so the database compares the exact decimal balance.
  const debit = await client.user.updateMany({
    where: { id: userId, cashBalance: { gte: tradeTotal } },
    data: { cashBalance: { decrement: tradeTotal } },
  });
  if (debit.count === 0) throw badRequest('Insufficient cash balance for this buy order');

  const where = holdingKey(userId, ticker);
  const existing = await client.holding.findUnique({ where });
  if (!existing) {
    return { holding: await client.holding.create({ data: { userId, ticker, quantity, averagePrice: tradePrice } }) };
  }

  const newQuantity = existing.quantity + quantity;
  const averagePrice = (existing.averagePrice * existing.quantity + tradeTotal) / newQuantity;
  return { holding: await client.holding.update({ where, data: { quantity: newQuantity, averagePrice } }) };
}

async function executeSell(client, { userId, ticker, quantity, tradePrice, tradeTotal }) {
  const where = holdingKey(userId, ticker);
  const existing = await client.holding.findUnique({ where });
  if (!existing || existing.quantity < quantity) {
    throw badRequest('You do not own enough shares to complete this sell order');
  }

  // A sold-out position loses its row; the ledger keeps the history.
  const remaining = existing.quantity - quantity;
  const holding = remaining ? await client.holding.update({ where, data: { quantity: remaining } }) : null;
  if (!holding) await client.holding.delete({ where });

  await client.user.update({ where: { id: userId }, data: { cashBalance: { increment: tradeTotal } } });
  return { holding, realizedPnl: roundToCents((tradePrice - existing.averagePrice) * quantity) };
}

const EXECUTORS = { [TRADE_SIDES.BUY]: executeBuy, [TRADE_SIDES.SELL]: executeSell };

/**
 * Fills at the close on the user's simDate. With no row for that exact date, the trade is
 * rejected. `expectedSimDate` is the date the client priced the order at: if the account
 * has moved on since (another tab or device), the order is refused rather than filled at
 * a price the user never saw.
 */
export function executeTrade(side, { userId, ticker, quantity, expectedSimDate }) {
  return prisma.$transaction(async (client) => {
    const { simDate } = await lockUserOrThrow(client, userId);
    if (toDateOnlyString(simDate) !== expectedSimDate) {
      throw conflict('Your simulated date changed in another tab or device. Prices have been refreshed, so please try again.');
    }

    const priceRow = await client.priceHistory.findUnique({ where: { ticker_date: { ticker, date: simDate } } });
    if (!priceRow) throw notFound(`No price data for ${ticker} on ${expectedSimDate}`);

    const tradePrice = priceRow.close;
    const tradeTotal = roundToCents(tradePrice * quantity);
    const { holding, realizedPnl } = await EXECUTORS[side](client, { userId, ticker, quantity, tradePrice, tradeTotal });

    await client.transaction.create({
      data: { userId, ticker, side, quantity, price: tradePrice, total: tradeTotal, realizedPnl, simDate },
    });
    const user = await client.user.update({ where: { id: userId }, data: { tradesExecuted: { increment: 1 } } });

    return { user: toPublicUser(user), holding, tradePrice, tradeTotal, realizedPnl };
  });
}
