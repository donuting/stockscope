import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/utils/database.js', async () => {
  const { createMockPrisma } = await import('./helpers/mockPrisma.js');
  return { prisma: createMockPrisma() };
});

const { prisma } = await import('../src/utils/database.js');
const { executeTrade, TRADE_SIDES } = await import('../src/services/tradeService.js');
const { resetMockPrisma } = await import('./helpers/mockPrisma.js');

const SIM_DATE = new Date('2020-01-02');
const USER = {
  id: 7,
  username: 'trader',
  email: 't@example.com',
  passwordHash: '$2b$10$shouldNeverLeave',
  cashBalance: 1000,
  simDate: SIM_DATE,
};
const order = (overrides) => ({ userId: 7, ticker: 'AAPL', quantity: 3, expectedSimDate: '2020-01-02', ...overrides });
const firstCall = (mock) => mock.mock.invocationCallOrder[0];

beforeEach(() => {
  resetMockPrisma(prisma);
  prisma.user.findUnique.mockResolvedValue(USER);
  prisma.user.update.mockResolvedValue(USER);
  prisma.user.updateMany.mockResolvedValue({ count: 1 });
  prisma.priceHistory.findUnique.mockResolvedValue({ ticker: 'AAPL', date: SIM_DATE, close: 100 });
  prisma.holding.create.mockImplementation(async ({ data }) => data);
  prisma.holding.update.mockImplementation(async ({ data }) => data);
});

describe('every trade', () => {
  it('locks the account row before reading or writing anything else', async () => {
    await executeTrade(TRADE_SIDES.BUY, order());

    expect(String(prisma.$queryRaw.mock.calls[0][0])).toMatch(/FOR UPDATE/);
    expect(firstCall(prisma.$queryRaw)).toBeLessThan(firstCall(prisma.user.findUnique));
    expect(firstCall(prisma.$queryRaw)).toBeLessThan(firstCall(prisma.user.updateMany));
  });

  it('refuses an order priced on a different date than the account is on', async () => {
    await expect(
      executeTrade(TRADE_SIDES.BUY, order({ expectedSimDate: '2019-12-31' }))
    ).rejects.toMatchObject({ status: 409 });

    expect(prisma.user.updateMany).not.toHaveBeenCalled();
    expect(prisma.transaction.create).not.toHaveBeenCalled();
  });

  it('refuses to fill without a price on the exact simDate', async () => {
    prisma.priceHistory.findUnique.mockResolvedValue(null);

    await expect(executeTrade(TRADE_SIDES.BUY, order())).rejects.toMatchObject({ status: 404 });
    expect(prisma.user.updateMany).not.toHaveBeenCalled();
  });

  it('records the simulated date in the ledger and counts the trade', async () => {
    await executeTrade(TRADE_SIDES.BUY, order());

    expect(prisma.transaction.create).toHaveBeenCalledWith({
      data: { userId: 7, ticker: 'AAPL', side: 'BUY', quantity: 3, price: 100, total: 300, simDate: SIM_DATE },
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 7 },
      data: { tradesExecuted: { increment: 1 } },
    });
  });

  it('never returns the password hash', async () => {
    const result = await executeTrade(TRADE_SIDES.BUY, order());

    expect(JSON.stringify(result)).not.toContain('shouldNeverLeave');
  });
});

describe('buy', () => {
  it('debits with a guarded update, so the balance check and the write are one statement', async () => {
    const result = await executeTrade(TRADE_SIDES.BUY, order());

    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: 7, cashBalance: { gte: 300 } },
      data: { cashBalance: { decrement: 300 } },
    });
    expect(result.tradeTotal).toBe(300);
    expect(result.holding).toMatchObject({ quantity: 3, averagePrice: 100 });
  });

  it('moves cash in whole cents', async () => {
    prisma.priceHistory.findUnique.mockResolvedValue({ ticker: 'AAPL', date: SIM_DATE, close: 10.123 });

    const result = await executeTrade(TRADE_SIDES.BUY, order());

    expect(result.tradeTotal).toBe(30.37);
  });

  it('rejects with 400 and writes nothing else when the guarded debit matches no row', async () => {
    prisma.user.updateMany.mockResolvedValue({ count: 0 });

    await expect(executeTrade(TRADE_SIDES.BUY, order({ quantity: 50 }))).rejects.toMatchObject({
      status: 400,
      message: expect.stringMatching(/insufficient cash/i),
    });

    expect(prisma.holding.create).not.toHaveBeenCalled();
    expect(prisma.holding.update).not.toHaveBeenCalled();
    expect(prisma.transaction.create).not.toHaveBeenCalled();
  });

  it('re-bases the average cost when adding to a position', async () => {
    prisma.holding.findUnique.mockResolvedValue({ quantity: 2, averagePrice: 70 });

    const result = await executeTrade(TRADE_SIDES.BUY, order({ quantity: 2 }));

    // (2 * 70 + 2 * 100) / 4
    expect(result.holding).toEqual({ quantity: 4, averagePrice: 85 });
  });
});

describe('sell', () => {
  const holdingKey = { where: { userId_ticker: { userId: 7, ticker: 'AAPL' } } };

  it('keeps the rest of a partly sold position and credits the proceeds', async () => {
    prisma.holding.findUnique.mockResolvedValue({ quantity: 5, averagePrice: 80 });

    const result = await executeTrade(TRADE_SIDES.SELL, order({ quantity: 2 }));

    expect(prisma.holding.update).toHaveBeenCalledWith({ ...holdingKey, data: { quantity: 3 } });
    expect(prisma.holding.delete).not.toHaveBeenCalled();
    expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 7 }, data: { cashBalance: { increment: 200 } } });
    expect(result.realizedPnl).toBe(40); // (100 - 80) * 2
  });

  it('deletes a position that is sold out', async () => {
    prisma.holding.findUnique.mockResolvedValue({ quantity: 5, averagePrice: 80 });

    const result = await executeTrade(TRADE_SIDES.SELL, order({ quantity: 5 }));

    expect(prisma.holding.delete).toHaveBeenCalledWith(holdingKey);
    expect(result.holding).toBeNull();
    expect(result.realizedPnl).toBe(100);
  });

  it.each([
    ['more shares than are held', { quantity: 5, averagePrice: 80 }],
    ['something not held', null],
  ])('rejects selling %s without crediting any cash', async (_label, holding) => {
    prisma.holding.findUnique.mockResolvedValue(holding);

    await expect(executeTrade(TRADE_SIDES.SELL, order({ quantity: 6 }))).rejects.toMatchObject({ status: 400 });

    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.transaction.create).not.toHaveBeenCalled();
  });
});
