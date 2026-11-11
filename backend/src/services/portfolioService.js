/** A user's portfolio: holdings marked to their simulated date, cash, net worth, and the trade ledger. */
import { prisma } from '../utils/database.js';
import { getUserOrThrow } from './userService.js';
import { closeOnOrBefore } from './pricingService.js';
import { toPublicTransaction, toPublicUser } from '../utils/serializers.js';

const TRANSACTION_HISTORY_LIMIT = 50;

/**
 * Marked at the close on simDate. A ticker with no bar that day falls back to its last
 * close, and to cost only when it has no history at all, rather than being valued at zero.
 */
async function getHoldingsWithPricing(userId, simDate) {
  const holdings = await prisma.holding.findMany({ where: { userId }, orderBy: { ticker: 'asc' } });
  if (holdings.length === 0) return [];

  const priceRows = await prisma.priceHistory.findMany({
    where: { ticker: { in: holdings.map((holding) => holding.ticker) }, date: simDate },
    select: { ticker: true, close: true },
  });
  const closeByTicker = new Map(priceRows.map((row) => [row.ticker, row.close]));

  return Promise.all(
    holdings.map(async (holding) => {
      const { ticker, quantity, averagePrice } = holding;
      const currentPrice = closeByTicker.get(ticker) ?? (await closeOnOrBefore(ticker, simDate)) ?? averagePrice;
      const marketValue = currentPrice * quantity;
      return { ...holding, currentPrice, marketValue, unrealizedPnl: marketValue - averagePrice * quantity };
    })
  );
}

export async function buildPortfolio(userId) {
  const user = toPublicUser(await getUserOrThrow(prisma, userId));
  const holdings = await getHoldingsWithPricing(userId, user.simDate);
  const holdingsValue = holdings.reduce((sum, holding) => sum + holding.marketValue, 0);

  return {
    user,
    holdings,
    totals: {
      cashBalance: user.cashBalance,
      holdingsValue,
      netWorth: user.cashBalance + holdingsValue,
      positions: holdings.length,
    },
  };
}

/** The current run's most recent trades, newest first. A reset clears them. */
export async function listTransactions(userId) {
  const transactions = await prisma.transaction.findMany({
    where: { userId },
    orderBy: { id: 'desc' },
    take: TRANSACTION_HISTORY_LIMIT,
  });
  return transactions.map(toPublicTransaction);
}
