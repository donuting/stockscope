import 'dotenv/config';
const { prisma } = require('./utils/database.js');
import { getUserOrThrow } from '../services/userService.js';
import { validateStartDate } from '../validators/simulatorValidator.js';
import { toPublicUser } from '../utils/serializeUser.js';
import { SIMULATOR_START_DATE, DEFAULT_CASH_BALANCE } from '../data/simulatorConfig.js';


// The next date that actually exists in the dataset on/after a given
// date — used to snap a chosen reset date forward past any
// weekend/holiday gap.
async function findTradingDayOnOrAfter(date) {
  const row = await prisma.priceHistory.findFirst({
    where: { date: { gte: date } },
    orderBy: { date: 'asc' },
    select: { date: true },
  });

  return row?.date ?? null;
}

const MAX_JUMP_DAYS = 3650; // ~10 years — generous sanity bound on custom jumps, not a UX limit

// req.userId is set by the authenticate middleware. Accepts an optional
// `days` in the body (default 1) — advances that many calendar days from
// simDate, then snaps forward to the next actual trading day. For the
// default of 1 this produces the exact same result as the old
// strictly-next-trading-day logic: adding 1 calendar day always lands
// somewhere strictly after simDate, and snapping forward from any point
// inside a weekend/holiday gap reaches the same next trading day either way.
export const advanceSimDate = async (req, res) => {
  try {
    const requestedDays = Number.parseInt(req.body?.days, 10);
    const days = Number.isInteger(requestedDays) && requestedDays > 0
      ? Math.min(requestedDays, MAX_JUMP_DAYS)
      : 1;

    const user = await getUserOrThrow(prisma, req.userId);

    const targetDate = new Date(user.simDate);
    targetDate.setDate(targetDate.getDate() + days);

    const nextTradingDay = await findTradingDayOnOrAfter(targetDate);

    if (!nextTradingDay) {
      return res.json({
        simDate: user.simDate,
        atEnd: true,
        message: 'You have reached the end of the simulation.',
      });
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { simDate: nextTradingDay },
    });

    res.json({ simDate: updatedUser.simDate, atEnd: false });
  } catch (error) {
    const status = error.status || 500;
    const message = status === 500 ? 'Failed to advance simulation day' : error.message;
    console.error('Failed to advance simulation day:', error);
    res.status(status).json({ error: message });
  }
};

// Jumping to a different start date isn't a small edit — it restarts
// the whole simulation, since holdings/transactions were built up
// against a completely different price history than the new date
// implies. The frontend is expected to have already confirmed this
// with the user; this endpoint doesn't ask again.
export const resetSimulation = async (req, res) => {
  const { valid, errors } = validateStartDate(req.body.startDate, { required: true });

  if (!valid) {
    return res.status(400).json({ error: 'Invalid reset payload', details: errors });
  }

  try {
    const requestedDate = new Date(req.body.startDate);
    const tradingDay = await findTradingDayOnOrAfter(requestedDate);
    const simDate = tradingDay ?? SIMULATOR_START_DATE;

    const updatedUser = await prisma.$transaction(async (client) => {
      await client.transaction.deleteMany({ where: { userId: req.userId } });
      await client.holding.deleteMany({ where: { userId: req.userId } });

      return client.user.update({
        where: { id: req.userId },
        data: { simDate, cashBalance: DEFAULT_CASH_BALANCE },
      });
    });

    res.json({ user: toPublicUser(updatedUser) });
  } catch (error) {
    console.error('Failed to reset simulation:', error);
    res.status(500).json({ error: 'Failed to reset simulation' });
  }
};

// Public — no auth needed, used by the Home page's stats panel.
// "Days simulated" sums how far every account has progressed from the
// simulator's start date, so it grows as people play, same as the trade
// count does — a community-wide activity stat, not a per-user one.
export const getSimulatorStats = async (req, res) => {
  try {
    const [totalTrades, users] = await Promise.all([
      prisma.transaction.count(),
      prisma.user.findMany({ select: { simDate: true } }),
    ]);

    const MS_PER_DAY = 1000 * 60 * 60 * 24;
    const totalDaysSimulated = users.reduce((sum, user) => {
      const daysElapsed = Math.round((user.simDate - SIMULATOR_START_DATE) / MS_PER_DAY);
      return sum + Math.max(daysElapsed, 0);
    }, 0);

    res.json({
      totalTrades,
      totalDaysSimulated,
      totalUsers: users.length,
    });
  } catch (error) {
    console.error('Failed to fetch simulator stats:', error);
    res.status(500).json({ error: 'Failed to fetch simulator stats' });
  }
};

export default { advanceSimDate, resetSimulation, getSimulatorStats };