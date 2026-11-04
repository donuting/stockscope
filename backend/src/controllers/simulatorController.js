/** The simulated clock: advancing it, restarting it, and the community-wide stats. */
import { prisma } from '../utils/database.js';
import { getUserOrThrow } from '../services/userService.js';
import { findTradingDayOnOrAfter } from '../services/pricingService.js';
import { toPublicUser } from '../utils/serializeUser.js';
import { addDaysUTC, daysBetweenUTC } from '../utils/dates.js';
import { toWholeNumber } from '../utils/stocks.js';
import { SIMULATOR_START_DATE, DEFAULT_CASH_BALANCE, MAX_JUMP_DAYS } from '../data/simulatorConfig.js';

const DEFAULT_JUMP_DAYS = 1;

export const advanceSimDate = async (req, res) => {
  const requestedDays = toWholeNumber(req.body?.days);
  const days = requestedDays > 0 ? Math.min(requestedDays, MAX_JUMP_DAYS) : DEFAULT_JUMP_DAYS;

  const user = await getUserOrThrow(prisma, req.userId);
  const nextTradingDay = await findTradingDayOnOrAfter(addDaysUTC(user.simDate, days));

  if (!nextTradingDay) {
    return res.json({ simDate: user.simDate, atEnd: true, message: 'You have reached the end of the simulation.' });
  }

  const { simDate } = await prisma.user.update({ where: { id: user.id }, data: { simDate: nextTradingDay } });
  res.json({ simDate, atEnd: false });
};

/** One transaction, so a failure can't leave old holdings valued against a new date. */
export const resetSimulation = async (req, res) => {
  const simDate = (await findTradingDayOnOrAfter(new Date(req.body.startDate))) ?? SIMULATOR_START_DATE;

  const user = await prisma.$transaction(async (client) => {
    await client.transaction.deleteMany({ where: { userId: req.userId } });
    await client.holding.deleteMany({ where: { userId: req.userId } });
    return client.user.update({ where: { id: req.userId }, data: { simDate, cashBalance: DEFAULT_CASH_BALANCE } });
  });

  res.json({ user: toPublicUser(user) });
};

/** Public, so it's grouped by date to keep the cost independent of the number of accounts. */
export const getSimulatorStats = async (req, res) => {
  const [totalTrades, usersByDate] = await Promise.all([
    prisma.transaction.count(),
    prisma.user.groupBy({ by: ['simDate'], _count: { _all: true } }),
  ]);

  const totalDaysSimulated = usersByDate.reduce(
    (sum, { simDate, _count }) => sum + Math.max(daysBetweenUTC(SIMULATOR_START_DATE, simDate), 0) * _count._all,
    0
  );

  res.json({ totalTrades, totalDaysSimulated });
};
