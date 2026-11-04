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

beforeEach(() => {
  resetMockPrisma(prisma);
  prisma.user.findUnique.mockResolvedValue(USER);
  prisma.priceHistory.findUnique.mockResolvedValue({ ticker: 'AAPL', date: SIM_DATE, close: 100 });
  prisma.transaction.create.mockImplementation(async ({ data }) => ({ id: 1, ...data }));
});

describe('buy', () => {
  it('debits with a guarded update, so the balance check and the write are one statement', async () => {
    prisma.user.updateMany.mockResolvedValue({ count: 1 });
    prisma.holding.findUnique.mockResolvedValue(null);
    prisma.holding.create.mockImplementation(async ({ data }) => data);

    const result = await executeTrade(TRADE_SIDES.BUY, { userId: 7, ticker: 'AAPL', quantity: 3 });

    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: 7, cashBalance: { gte: 300 } },
      data: { cashBalance: { decrement: 300 } },
    });
    expect(result.tradeTotal).toBe(300);
    expect(result.holding).toMatchObject({ quantity: 3, averagePrice: 100 });
  });

  it('rejects with 400 and writes nothing else when the guarded debit matches no row', async () => {
    prisma.user.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      executeTrade(TRADE_SIDES.BUY, { userId: 7, ticker: 'AAPL', quantity: 50 })
    ).rejects.toMatchObject({ status: 400, message: expect.stringMatching(/insufficient cash/i) });

    expect(prisma.holding.create).not.toHaveBeenCalled();
    expect(prisma.holding.update).not.toHaveBeenCalled();
    expect(prisma.transaction.create).not.toHaveBeenCalled();
  });

  it('re-bases the average cost when adding to a position', async () => {
    prisma.user.updateMany.mockResolvedValue({ count: 1 });
    prisma.holding.findUnique.mockResolvedValue({ quantity: 2, averagePrice: 70 });
    prisma.holding.update.mockImplementation(async ({ data }) => data);

    const result = await executeTrade(TRADE_SIDES.BUY, { userId: 7, ticker: 'AAPL', quantity: 2 });

    // (2 * 70 + 2 * 100) / 4
    expect(result.holding).toEqual({ quantity: 4, averagePrice: 85 });
  });

  it('reports a unique-index collision from a concurrent first buy as a retryable 409', async () => {
    prisma.user.updateMany.mockResolvedValue({ count: 1 });
    prisma.holding.findUnique.mockResolvedValue(null);
    prisma.holding.create.mockRejectedValue(Object.assign(new Error('dup'), { code: 'P2002' }));

    await expect(
      executeTrade(TRADE_SIDES.BUY, { userId: 7, ticker: 'AAPL', quantity: 1 })
    ).rejects.toMatchObject({ status: 409 });
  });

  it('never returns the password hash', async () => {
    prisma.user.updateMany.mockResolvedValue({ count: 1 });
    prisma.holding.findUnique.mockResolvedValue(null);
    prisma.holding.create.mockImplementation(async ({ data }) => data);

    const result = await executeTrade(TRADE_SIDES.BUY, { userId: 7, ticker: 'AAPL', quantity: 1 });

    expect(JSON.stringify(result)).not.toContain('shouldNeverLeave');
  });
});

describe('sell', () => {
  beforeEach(() => {
    prisma.user.update.mockResolvedValue({ ...USER, cashBalance: 1500 });
  });

  it('removes shares with a guarded update and deletes an emptied position', async () => {
    prisma.holding.findUnique
      .mockResolvedValueOnce({ quantity: 5, averagePrice: 80 }) // before
      .mockResolvedValueOnce(null); // after the zero-quantity row is deleted
    prisma.holding.updateMany.mockResolvedValue({ count: 1 });

    const result = await executeTrade(TRADE_SIDES.SELL, { userId: 7, ticker: 'AAPL', quantity: 5 });

    expect(prisma.holding.updateMany).toHaveBeenCalledWith({
      where: { userId: 7, ticker: 'AAPL', quantity: { gte: 5 } },
      data: { quantity: { decrement: 5 } },
    });
    expect(prisma.holding.deleteMany).toHaveBeenCalledWith({
      where: { userId: 7, ticker: 'AAPL', quantity: 0 },
    });
    expect(result.holding).toBeNull();
    expect(result.realizedPnl).toBe(100); // (100 - 80) * 5
  });

  it('rejects when a concurrent sell already took the shares', async () => {
    // The pre-read still sees the old position, but the guarded update —
    // which is what actually runs against the latest row — matches nothing.
    prisma.holding.findUnique.mockResolvedValue({ quantity: 5, averagePrice: 80 });
    prisma.holding.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      executeTrade(TRADE_SIDES.SELL, { userId: 7, ticker: 'AAPL', quantity: 5 })
    ).rejects.toMatchObject({ status: 400 });

    expect(prisma.transaction.create).not.toHaveBeenCalled();
  });

  it('rejects selling something not held', async () => {
    prisma.holding.findUnique.mockResolvedValue(null);

    await expect(
      executeTrade(TRADE_SIDES.SELL, { userId: 7, ticker: 'AAPL', quantity: 1 })
    ).rejects.toMatchObject({ status: 400 });
  });
});

it('refuses to fill without a price on the exact simDate', async () => {
  prisma.priceHistory.findUnique.mockResolvedValue(null);

  await expect(
    executeTrade(TRADE_SIDES.BUY, { userId: 7, ticker: 'AAPL', quantity: 1 })
  ).rejects.toMatchObject({ status: 404 });
});
