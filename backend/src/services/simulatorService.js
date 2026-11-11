/** The simulated clock: advancing it, restarting it, and the community-wide stats. */
import { prisma } from '../utils/database.js';
import { lockUserOrThrow } from './userService.js';
import { findTradingDayOnOrAfter } from './pricingService.js';
import { addDaysUTC, daysBetweenUTC } from '../utils/dates.js';
import { SIMULATOR_START_DATE, DEFAULT_CASH_BALANCE } from '../config/simulator.js';

/** Moves simDate to the first trading day at least `days` ahead. `atEnd` when the dataset has none. */
export function advanceSimDate(userId, days) {
  return prisma.$transaction(async (client) => {
    const { simDate } = await lockUserOrThrow(client, userId);
    const nextTradingDay = await findTradingDayOnOrAfter(addDaysUTC(simDate, days), client);
    if (!nextTradingDay) return { simDate, atEnd: true };

    await client.user.update({
      where: { id: userId },
      data: { simDate: nextTradingDay, daysSimulated: { increment: daysBetweenUTC(simDate, nextTradingDay) } },
    });
    return { simDate: nextTradingDay, atEnd: false };
  });
}

/** One transaction, so a failure can't leave old holdings valued against a new date. */
export async function resetSimulation(userId, startDate) {
  const simDate = (await findTradingDayOnOrAfter(startDate)) ?? SIMULATOR_START_DATE;

  return prisma.$transaction(async (client) => {
    await lockUserOrThrow(client, userId);
    await client.transaction.deleteMany({ where: { userId } });
    await client.holding.deleteMany({ where: { userId } });
    return client.user.update({ where: { id: userId }, data: { simDate, cashBalance: DEFAULT_CASH_BALANCE } });
  });
}

/** Sums of per-account lifetime counters, so a reset never lowers the public totals. */
export async function getSimulatorStats() {
  const { _sum } = await prisma.user.aggregate({ _sum: { tradesExecuted: true, daysSimulated: true } });
  return { totalTrades: _sum.tradesExecuted ?? 0, totalDaysSimulated: _sum.daysSimulated ?? 0 };
}
