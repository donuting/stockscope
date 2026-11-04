/** A user's portfolio: holdings marked to their simulated date, plus cash and net worth. */
import { prisma } from '../utils/database.js';
import { getUserOrThrow } from './userService.js';
import { toPublicUser } from '../utils/serializeUser.js';

/** A ticker with no close on simDate is shown at cost, rather than dropped or valued at zero. */
async function getHoldingsWithPricing(userId, simDate) {
  const holdings = await prisma.holding.findMany({ where: { userId }, orderBy: { ticker: 'asc' } });
  if (holdings.length === 0) return [];

  const priceRows = await prisma.priceHistory.findMany({
    where: { ticker: { in: holdings.map((holding) => holding.ticker) }, date: simDate },
    select: { ticker: true, close: true },
  });
  const closeByTicker = new Map(priceRows.map((row) => [row.ticker, row.close]));

  return holdings.map((holding) => {
    const currentPrice = closeByTicker.get(holding.ticker) ?? holding.averagePrice;
    const marketValue = currentPrice * holding.quantity;
    const costBasis = holding.averagePrice * holding.quantity;
    return { ...holding, currentPrice, marketValue, unrealizedPnl: marketValue - costBasis };
  });
}

export async function buildPortfolio(userId) {
  const user = await getUserOrThrow(prisma, userId);
  const holdings = await getHoldingsWithPricing(userId, user.simDate);
  const holdingsValue = holdings.reduce((sum, holding) => sum + holding.marketValue, 0);

  return {
    user: toPublicUser(user),
    holdings,
    totals: {
      cashBalance: user.cashBalance,
      holdingsValue,
      netWorth: user.cashBalance + holdingsValue,
      positions: holdings.length,
    },
  };
}
