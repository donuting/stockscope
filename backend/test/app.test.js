/**
 * HTTP-level tests: the real Express app, real middleware and routing, with
 * only the database replaced. These check behaviour a client can observe —
 * status codes, error bodies, headers, and that auth and rate limits sit in
 * front of the routes they're meant to guard.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

vi.mock('../src/utils/database.js', async () => {
  const { createMockPrisma } = await import('./helpers/mockPrisma.js');
  return { prisma: createMockPrisma() };
});

const { prisma } = await import('../src/utils/database.js');
const { createApp } = await import('../src/app.js');
const { resetMockPrisma } = await import('./helpers/mockPrisma.js');
const { SIMULATOR_END_DATE } = await import('../src/config/simulator.js');

const SECRET = process.env.JWT_SECRET;
const tokenFor = (userId, options = {}) => jwt.sign({ userId }, SECRET, { expiresIn: '1h', ...options });
const bearer = (userId) => `Bearer ${tokenFor(userId)}`;

const USER = {
  id: 42,
  username: 'u',
  email: 'u@x.co',
  cashBalance: 10,
  simDate: new Date('2020-01-02'),
  passwordHash: 'secret-hash',
};

const app = createApp();

// The limiters are per IP and live as long as this file, so tests that would trip
// each other's limits each pose as their own client.
let lastClient = 0;
const fromNewClient = (pending) => pending.set('X-Forwarded-For', `10.0.0.${(lastClient += 1)}`);

beforeEach(() => {
  resetMockPrisma(prisma);
});

describe('basics', () => {
  it('serves the health check', async () => {
    const response = await request(app).get('/api');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const response = await request(app).get('/api/nope');
    expect(response.status).toBe(404);
    expect(response.body.error).toMatch(/not found/i);
  });

  it('sends security headers and hides the framework', async () => {
    const response = await request(app).get('/api');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('answers malformed JSON with a 400, not a 500', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"username": ');
    expect(response.status).toBe(400);
  });

  it('refuses oversized bodies', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ username: 'u', password: 'x'.repeat(20_000) });
    expect(response.status).toBe(413);
  });
});

describe('errors', () => {
  it('hides the message and stack of an unexpected failure', async () => {
    prisma.user.aggregate.mockRejectedValue(new Error('connect ECONNREFUSED 10.0.0.5:5432 password=hunter2'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).get('/api/simulator/stats');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'Internal server error' });
  });

  it('reports a sleeping database as a quiet, retryable 503', async () => {
    prisma.user.aggregate.mockRejectedValue(Object.assign(new Error('Failed to connect to db.internal'), { code: 'ECONNREFUSED' }));
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    logged.mockClear();

    const response = await request(app).get('/api/simulator/stats');

    expect(response.status).toBe(503);
    expect(response.body.error).toMatch(/waking up/i);
    expect(JSON.stringify(response.body)).not.toContain('db.internal');
    expect(logged).not.toHaveBeenCalled();
  });

  it('does not 500 on a repeated query param', async () => {
    prisma.stock.findUnique.mockResolvedValue({ ticker: 'AAPL' });
    prisma.priceHistory.findMany.mockResolvedValue([]);

    const response = await request(app).get('/api/stocks/AAPL/history?range=1W&range=1M');

    expect(response.status).toBe(200);
    expect(response.body.range).toBe('1W');
  });
});

describe('market data', () => {
  const pricedAt = () => prisma.priceHistory.groupBy.mock.calls[0][0].where.date.lte;

  beforeEach(() => {
    prisma.priceHistory.groupBy.mockResolvedValue([]);
  });

  it("prices a logged-in request at the account's simDate, whatever date the request asks for", async () => {
    prisma.user.findUnique.mockResolvedValue(USER);

    const response = await request(app).get('/api/stocks?asOf=2025-12-30').set('Authorization', bearer(42));

    expect(response.status).toBe(200);
    expect(pricedAt()).toEqual(USER.simDate);
  });

  it("prices a guest at the dataset's latest date", async () => {
    await request(app).get('/api/stocks?asOf=2016-01-04');

    expect(pricedAt()).toEqual(SIMULATOR_END_DATE);
  });

  it('answers an expired token with a 401 rather than guest prices', async () => {
    const expired = tokenFor(42, { expiresIn: -10 });

    const response = await request(app).get('/api/stocks').set('Authorization', `Bearer ${expired}`);

    expect(response.status).toBe(401);
    expect(prisma.priceHistory.groupBy).not.toHaveBeenCalled();
  });

  it('falls back to the default for an unknown range instead of echoing it', async () => {
    prisma.stock.findUnique.mockResolvedValue({ ticker: 'AAPL' });
    prisma.priceHistory.findMany.mockResolvedValue([]);

    const response = await request(app).get('/api/stocks/AAPL/history?range=bogus');

    expect(response.body.range).toBe('1W');
  });

  it('answers a malformed ticker with a 404 without querying or echoing it', async () => {
    const response = await request(app).get('/api/stocks/%3Cscript%3E/analysis');

    expect(response.status).toBe(404);
    expect(response.body.error).not.toContain('script');
    expect(prisma.stock.findUnique).not.toHaveBeenCalled();
  });
});

describe('simulator', () => {
  it('sums the lifetime counters and exposes no user count', async () => {
    prisma.user.aggregate.mockResolvedValue({ _sum: { tradesExecuted: 7, daysSimulated: 30 } });

    const response = await request(app).get('/api/simulator/stats');

    expect(response.body).toEqual({ totalTrades: 7, totalDaysSimulated: 30 });
  });

  it('reports zeros before anyone has signed up', async () => {
    prisma.user.aggregate.mockResolvedValue({ _sum: { tradesExecuted: null, daysSimulated: null } });

    expect((await request(app).get('/api/simulator/stats')).body).toEqual({ totalTrades: 0, totalDaysSimulated: 0 });
  });

  it('counts the calendar days an advance actually moved', async () => {
    prisma.user.findUnique.mockResolvedValue(USER);
    prisma.priceHistory.findFirst.mockResolvedValue({ date: new Date('2020-01-06') });

    const response = await request(app).post('/api/simulator/next-day').set('Authorization', bearer(42)).send({ days: 2 });

    expect(response.body).toEqual({ simDate: '2020-01-06T00:00:00.000Z', atEnd: false });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 42 },
      data: { simDate: new Date('2020-01-06'), daysSimulated: { increment: 4 } },
    });
  });

  it('rejects a bad jump instead of silently advancing one day', async () => {
    const response = await request(app).post('/api/simulator/next-day').set('Authorization', bearer(42)).send({ days: -5 });

    expect(response.status).toBe(400);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('authentication', () => {
  it('rejects a missing token', async () => {
    expect((await request(app).get('/api/portfolio')).status).toBe(401);
  });

  it('rejects a token signed with a different secret', async () => {
    const forged = jwt.sign({ userId: 1 }, 'some-other-secret-of-sufficient-length!!');
    const response = await request(app).get('/api/portfolio').set('Authorization', `Bearer ${forged}`);
    expect(response.status).toBe(401);
  });

  it('rejects an unsigned (alg: none) token', async () => {
    const unsigned = jwt.sign({ userId: 1 }, null, { algorithm: 'none' });
    const response = await request(app).get('/api/portfolio').set('Authorization', `Bearer ${unsigned}`);
    expect(response.status).toBe(401);
  });

  it('rejects an expired token', async () => {
    const expired = tokenFor(1, { expiresIn: -10 });
    const response = await request(app).get('/api/portfolio').set('Authorization', `Bearer ${expired}`);
    expect(response.status).toBe(401);
  });

  it('rejects a validly signed token whose userId is not an integer', async () => {
    const odd = jwt.sign({ userId: { gt: 0 } }, SECRET);
    const response = await request(app).get('/api/portfolio').set('Authorization', `Bearer ${odd}`);
    expect(response.status).toBe(401);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('rejects a good token whose account has been deleted', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    expect((await request(app).get('/api/portfolio').set('Authorization', bearer(42))).status).toBe(401);
  });

  it('accepts a good token and scopes every query to its user', async () => {
    prisma.user.findUnique.mockResolvedValue(USER);
    prisma.holding.findMany.mockResolvedValue([]);
    prisma.transaction.findMany.mockResolvedValue([{ id: 1, userId: 42, total: '300.10', realizedPnl: null }]);

    const portfolio = await request(app).get('/api/portfolio').set('Authorization', bearer(42));
    const transactions = await request(app).get('/api/portfolio/transactions').set('Authorization', bearer(42));

    expect(portfolio.status).toBe(200);
    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { id: 42 } });
    expect(prisma.holding.findMany.mock.calls[0][0].where).toEqual({ userId: 42 });
    expect(prisma.transaction.findMany.mock.calls[0][0].where).toEqual({ userId: 42 });
    expect(transactions.body).toEqual([expect.objectContaining({ id: 1, total: 300.1, realizedPnl: null })]);
    expect(JSON.stringify([portfolio.body, transactions.body])).not.toContain('secret-hash');
  });
});

describe('registration', () => {
  const registration = { username: 'newbie', email: 'n@x.co', password: 'correct horse' };

  beforeEach(() => {
    prisma.user.count.mockResolvedValue(0);
    prisma.priceHistory.findFirst.mockResolvedValue({ date: new Date('2015-01-02') });
    prisma.user.create.mockImplementation(async ({ data }) => ({ id: 1, cashBalance: 100000, ...data }));
  });

  it('ignores account fields the client tries to set for itself', async () => {
    const response = await fromNewClient(request(app).post('/api/auth/register')).send({
      ...registration,
      cashBalance: 1e9,
      tradesExecuted: 500,
      id: 1,
    });

    expect(response.status).toBe(201);
    expect(Object.keys(prisma.user.create.mock.calls[0][0].data).sort()).toEqual(['email', 'passwordHash', 'simDate', 'username']);
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
  });

  it('allows one new account per client per day', async () => {
    const client = '10.9.9.9';
    const first = await request(app).post('/api/auth/register').set('X-Forwarded-For', client).send(registration);
    const second = await request(app).post('/api/auth/register').set('X-Forwarded-For', client).send(registration);

    expect(first.status).toBe(201);
    expect(second.status).toBe(429);
    expect(prisma.user.create).toHaveBeenCalledTimes(1);
  });

  it('pauses sign-ups site-wide past the daily cap, however many clients ask', async () => {
    prisma.user.count.mockResolvedValue(200);

    const response = await fromNewClient(request(app).post('/api/auth/register')).send(registration);

    expect(response.status).toBe(429);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });
});

describe('login', () => {
  const attempt = (username) => request(app).post('/api/auth/login').send({ username, password: 'guess' });

  it('gives the same answer for an unknown user and a wrong password', async () => {
    const passwordHash = await bcrypt.hash('right-password', 4);

    prisma.user.findUnique.mockResolvedValueOnce(null);
    const unknownUser = await attempt('ghost');

    prisma.user.findUnique.mockResolvedValueOnce({ id: 1, username: 'real', passwordHash });
    const wrongPassword = await attempt('real');

    expect(unknownUser.status).toBe(401);
    expect(wrongPassword.status).toBe(401);
    expect(unknownUser.body).toEqual(wrongPassword.body);
  });

  it('rate limits repeated failures from one IP', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    const statuses = [];
    for (let i = 0; i < 11; i += 1) statuses.push((await attempt(`ghost${i}`)).status);

    // The limiter is shared across this file, so failures from earlier tests
    // count too: the 429 can arrive before the 11th attempt, but must arrive,
    // and everything before it must be an ordinary 401.
    const firstLimited = statuses.indexOf(429);
    expect(firstLimited).toBeGreaterThan(0);
    expect(statuses.slice(0, firstLimited).every((status) => status === 401)).toBe(true);
    expect(statuses.slice(firstLimited).every((status) => status === 429)).toBe(true);
  });

  it('rate limits guesses at one account even when each comes from a different IP', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    const statuses = [];
    for (let i = 0; i < 21; i += 1) statuses.push((await fromNewClient(attempt('Victim'))).status);

    expect(statuses.slice(0, 20).every((status) => status === 401)).toBe(true);
    expect(statuses[20]).toBe(429);
  });
});

describe('trading', () => {
  const order = { ticker: 'AAPL', quantity: 1, simDate: '2020-01-02' };
  // The trade limiter allows one order a second per account, so each test trades as its own user.
  let lastTrader = 100;
  const placeOrder = (userId, body) => request(app).post('/api/trade/buy').set('Authorization', bearer(userId)).send(body);

  it('requires authentication before anything else', async () => {
    const response = await request(app).post('/api/trade/buy').send(order);
    expect(response.status).toBe(401);
  });

  it.each([
    ['a negative quantity', { ...order, quantity: -5 }],
    ['zero shares', { ...order, quantity: 0 }],
    ['a fractional quantity', { ...order, quantity: 0.5 }],
    ['a quantity the old parser would have silently changed', { ...order, quantity: '1e3' }],
  ])('rejects %s before any money moves', async (_label, body) => {
    const response = await placeOrder((lastTrader += 1), body);

    expect(response.status).toBe(400);
    expect(response.body.details).toContain('"quantity" must be a positive whole number');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects an order that does not say which date it was priced at', async () => {
    const response = await placeOrder(200, { ticker: 'AAPL', quantity: 1 });

    expect(response.status).toBe(400);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('allows one order a second per account', async () => {
    const [first, second] = [await placeOrder(201, {}), await placeOrder(201, {})];

    expect(first.status).toBe(400);
    expect(second.status).toBe(429);
  });

  it("trades on the token's account, ignoring a userId in the body", async () => {
    prisma.user.findUnique.mockResolvedValue({ ...USER, id: 202 });
    prisma.priceHistory.findUnique.mockResolvedValue(null);

    await placeOrder(202, { ...order, userId: 1 });

    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { id: 202 } });
  });
});

describe('watchlist', () => {
  it('rejects a malformed ticker before touching the database', async () => {
    const response = await request(app)
      .post('/api/watchlist')
      .set('Authorization', bearer(1))
      .send({ ticker: 'not a ticker' });

    expect(response.status).toBe(400);
    expect(prisma.stock.findUnique).not.toHaveBeenCalled();
  });
});

describe('admin roster endpoint', () => {
  it('rejects a wrong key', async () => {
    const response = await request(app).post('/api/stocks').set('X-Admin-Key', 'wrong').send({ ticker: 'ZZZ' });
    expect(response.status).toBe(401);
    expect(prisma.stock.upsert).not.toHaveBeenCalled();
  });

  it('writes only roster fields with the right key', async () => {
    prisma.stock.upsert.mockImplementation(async ({ create }) => create);

    const response = await request(app)
      .post('/api/stocks')
      .set('X-Admin-Key', process.env.ADMIN_API_KEY)
      .send({ ticker: 'zzz', name: ' Zed Corp ', price: 999 });

    expect(response.status).toBe(200);
    const { create, update } = prisma.stock.upsert.mock.calls[0][0];
    expect(create).toEqual({ ticker: 'ZZZ', name: 'Zed Corp', sector: null });
    expect(update).not.toHaveProperty('price');
  });
});
