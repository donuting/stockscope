/** Real simultaneous transactions against a disposable Postgres. Every row here belongs to this run. */
import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { config } from '../src/config/env.js';
import { prisma } from '../src/utils/database.js';
import { advanceSimDate, resetSimulation } from '../src/services/simulatorService.js';
import { executeTrade, TRADE_SIDES } from '../src/services/tradeService.js';
import { lockUserOrThrow } from '../src/services/userService.js';

const { BUY, SELL } = TRADE_SIDES;
const RUN = `itest-${Date.now()}`;
const TICKER = 'ITEST';
// Past the real dataset, so these rows are the only trading days the date lookups can find.
const DAYS = ['2030-01-02', '2030-01-03', '2030-01-04', '2030-01-05', '2030-01-06'];
const [DAY_ONE] = DAYS;
const PRICE = 100;
const START_CASH = 100_000;
const BURST = 8;
const LOCK_HOLD_MS = 1500;
const HOLDER_TIMEOUT_MS = 20_000;
const INT_MAX = 2_147_483_647;
const HUGE_ORDER = 1_000_000;

const [FILLED, REJECTED, STALE] = [200, 400, 409];
const utc = (day) => new Date(day);
let userCount = 0;

function createUser(data = {}) {
  userCount += 1;
  const username = `${RUN}-${userCount}`;
  return prisma.user.create({ data: { username, email: `${username}@example.test`, passwordHash: 'x', simDate: utc(DAY_ONE), ...data } });
}

const trade = (side, userId, quantity = 1) => executeTrade(side, { userId, ticker: TICKER, quantity, expectedSimDate: DAY_ONE });
const createHolding = (userId, quantity, averagePrice = PRICE) => prisma.holding.create({ data: { userId, ticker: TICKER, quantity, averagePrice } });
const statusOf = (result) => (result.status === 'fulfilled' ? FILLED : (result.reason.status ?? result.reason.code ?? String(result.reason)));
const settle = async (operations) => (await Promise.allSettled(operations)).map(statusOf);
const burst = (operation) => settle(Array.from({ length: BURST }, operation));
const tally = (statuses) => statuses.reduce((counts, status) => ({ ...counts, [status]: (counts[status] ?? 0) + 1 }), {});

async function books(userId) {
  const [user, holding, ledger] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.holding.findUnique({ where: { userId_ticker: { userId, ticker: TICKER } } }),
    prisma.transaction.findMany({ where: { userId } }),
  ]);
  return { user, holding, ledger, cash: Number(user.cashBalance) };
}

const lockWaiters = async () => {
  const [{ waiting }] = await prisma.$queryRaw`
    SELECT count(*)::int AS waiting FROM pg_stat_activity
    WHERE wait_event_type = 'Lock' AND query ILIKE '%"User"%FOR UPDATE%'`;
  return waiting;
};

beforeAll(async () => {
  if (config.databaseUrl !== process.env.TEST_DATABASE_URL) throw new Error('Not connected to TEST_DATABASE_URL');
  await prisma.stock.deleteMany({ where: { ticker: TICKER } });
  await prisma.stock.create({ data: { ticker: TICKER } });
  await prisma.priceHistory.createMany({
    data: DAYS.map((day) => ({ ticker: TICKER, date: utc(day), open: PRICE, high: PRICE, low: PRICE, close: PRICE, volume: 1 })),
  });
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { username: { startsWith: RUN } } });
  await prisma.stock.deleteMany({ where: { ticker: TICKER } });
  await prisma.$disconnect();
});

describe('simultaneous orders on one account', () => {
  it('fills only what the cash covers and opens one position', async () => {
    const affordable = 3;
    const { id } = await createUser({ cashBalance: affordable * PRICE });

    const statuses = await burst(() => trade(BUY, id));

    expect(tally(statuses)).toEqual({ [FILLED]: affordable, [REJECTED]: BURST - affordable });
    const { cash, holding, ledger, user } = await books(id);
    expect(cash).toBe(0);
    expect(holding).toMatchObject({ quantity: affordable, averagePrice: PRICE });
    expect(ledger).toHaveLength(affordable);
    expect(user.tradesExecuted).toBe(affordable);
  });

  it('sells each share once', async () => {
    const owned = 3;
    const cost = 80;
    const { id } = await createUser();
    await createHolding(id, owned, cost);

    const statuses = await burst(() => trade(SELL, id));

    expect(tally(statuses)).toEqual({ [FILLED]: owned, [REJECTED]: BURST - owned });
    const { cash, holding, ledger } = await books(id);
    expect(cash).toBe(START_CASH + owned * PRICE);
    expect(holding).toBeNull();
    expect(ledger.reduce((sum, row) => sum + Number(row.realizedPnl), 0)).toBe(owned * (PRICE - cost));
  });

  it('loses no update when buys and sells interleave', async () => {
    const owned = 20;
    const { id } = await createUser();
    await createHolding(id, owned);

    const statuses = await settle(Array.from({ length: BURST }, (_, index) => trade(index % 2 ? SELL : BUY, id)));

    expect(tally(statuses)).toEqual({ [FILLED]: BURST });
    const { cash, holding, ledger } = await books(id);
    expect(cash).toBe(START_CASH);
    expect(holding.quantity).toBe(owned);
    expect(ledger).toHaveLength(BURST);
  });
});

describe('orders racing the simulated clock', () => {
  it('fills on the priced date or refuses, never on the next day', async () => {
    const { id } = await createUser();

    const [advance, ...orders] = await settle([advanceSimDate(id, 1), ...Array.from({ length: BURST }, () => trade(BUY, id))]);

    expect(advance).toBe(FILLED);
    expect(orders.every((status) => [FILLED, STALE].includes(status))).toBe(true);
    const filled = orders.filter((status) => status === FILLED).length;
    const { cash, holding, ledger, user } = await books(id);
    expect(user.simDate).toEqual(utc(DAYS[1]));
    expect(ledger).toHaveLength(filled);
    expect(ledger.every((row) => row.simDate.getTime() === utc(DAY_ONE).getTime())).toBe(true);
    expect(cash).toBe(START_CASH - filled * PRICE);
    expect(holding?.quantity ?? 0).toBe(filled);
  });

  it('applies every simultaneous advance', async () => {
    const steps = DAYS.length - 1;
    const { id } = await createUser();

    await Promise.all(Array.from({ length: steps }, () => advanceSimDate(id, 1)));

    const { user } = await books(id);
    expect(user.simDate).toEqual(utc(DAYS[steps]));
    expect(user.daysSimulated).toBe(steps);
  });

  it('keeps the books consistent when a reset races orders', async () => {
    const { id } = await createUser();

    const [reset, ...orders] = await settle([resetSimulation(id, utc(DAY_ONE)), ...Array.from({ length: BURST }, () => trade(BUY, id))]);

    expect(reset).toBe(FILLED);
    expect(orders.every((status) => status === FILLED)).toBe(true);
    const { cash, holding, ledger, user } = await books(id);
    expect(cash).toBe(START_CASH - ledger.length * PRICE);
    expect(holding?.quantity ?? 0).toBe(ledger.length);
    expect(user.tradesExecuted).toBe(BURST);
  });
});

describe('the row lock', () => {
  it('holds an order until released and leaves other accounts alone', async () => {
    const [held, other] = await Promise.all([createUser(), createUser()]);
    let release;
    const released = new Promise((resolve) => { release = resolve; });
    let signalLocked;
    const locked = new Promise((resolve) => { signalLocked = resolve; });
    const holder = prisma.$transaction(async (client) => {
      await lockUserOrThrow(client, held.id);
      signalLocked();
      await released;
    }, { timeout: HOLDER_TIMEOUT_MS });
    await locked;

    await expect(trade(BUY, other.id)).resolves.toBeDefined();

    let filled = false;
    const blocked = trade(BUY, held.id).then(() => { filled = true; });
    await sleep(LOCK_HOLD_MS);
    expect(filled).toBe(false);
    expect(await lockWaiters()).toBeGreaterThanOrEqual(1);

    release();
    await Promise.all([holder, blocked]);
    expect(filled).toBe(true);
  });

  it('undoes the debit when a later step of the trade fails', async () => {
    const cashBalance = HUGE_ORDER * PRICE;
    const { id } = await createUser({ cashBalance });
    await createHolding(id, INT_MAX);

    await expect(trade(BUY, id, HUGE_ORDER)).rejects.toThrow();

    const { cash, holding, ledger, user } = await books(id);
    expect(cash).toBe(cashBalance);
    expect(holding.quantity).toBe(INT_MAX);
    expect(ledger).toHaveLength(0);
    expect(user.tradesExecuted).toBe(0);
  });
});
