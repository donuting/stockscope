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

const SECRET = process.env.JWT_SECRET;
const tokenFor = (userId, options = {}) => jwt.sign({ userId }, SECRET, { expiresIn: '1h', ...options });

const app = createApp();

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
    prisma.user.groupBy.mockRejectedValue(new Error('connect ECONNREFUSED 10.0.0.5:1433 password=hunter2'));
    prisma.transaction.count.mockResolvedValue(0);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).get('/api/simulator/stats');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'Internal server error' });
  });

  it('reports a sleeping database as a quiet, retryable 503', async () => {
    prisma.user.groupBy.mockRejectedValue(Object.assign(new Error('Failed to connect to db.internal'), { code: 'ECONNREFUSED' }));
    prisma.transaction.count.mockResolvedValue(0);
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

  it('weights days simulated by accounts per date and exposes no user count', async () => {
    prisma.transaction.count.mockResolvedValue(7);
    prisma.user.groupBy.mockResolvedValue([
      { simDate: new Date('2015-01-12'), _count: { _all: 3 } },
      { simDate: new Date('2015-01-02'), _count: { _all: 5 } },
    ]);

    const response = await request(app).get('/api/simulator/stats');

    expect(response.body).toEqual({ totalTrades: 7, totalDaysSimulated: 30 });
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

  it('accepts a good token and scopes the query to its user', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 42,
      username: 'u',
      email: 'u@x.co',
      cashBalance: 10,
      simDate: new Date('2020-01-02'),
      passwordHash: 'secret-hash',
    });
    prisma.holding.findMany.mockResolvedValue([]);

    const response = await request(app).get('/api/portfolio').set('Authorization', `Bearer ${tokenFor(42)}`);

    expect(response.status).toBe(200);
    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { id: 42 } });
    expect(JSON.stringify(response.body)).not.toContain('secret-hash');
  });
});

describe('login', () => {
  it('gives the same answer for an unknown user and a wrong password', async () => {
    const passwordHash = await bcrypt.hash('right-password', 4);

    prisma.user.findUnique.mockResolvedValueOnce(null);
    const unknownUser = await request(app).post('/api/auth/login').send({ username: 'ghost', password: 'x' });

    prisma.user.findUnique.mockResolvedValueOnce({ id: 1, username: 'real', passwordHash });
    const wrongPassword = await request(app).post('/api/auth/login').send({ username: 'real', password: 'x' });

    expect(unknownUser.status).toBe(401);
    expect(wrongPassword.status).toBe(401);
    expect(unknownUser.body).toEqual(wrongPassword.body);
  });

  it('rate limits repeated failures from one IP', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    const statuses = [];
    for (let i = 0; i < 11; i += 1) {
      const response = await request(app).post('/api/auth/login').send({ username: 'ghost', password: 'guess' });
      statuses.push(response.status);
    }

    // The limiter is shared across this file, so failures from earlier tests
    // count too: the 429 can arrive before the 11th attempt, but must arrive,
    // and everything before it must be an ordinary 401.
    const firstLimited = statuses.indexOf(429);
    expect(firstLimited).toBeGreaterThan(0);
    expect(statuses.slice(0, firstLimited).every((status) => status === 401)).toBe(true);
    expect(statuses.slice(firstLimited).every((status) => status === 429)).toBe(true);
  });
});

describe('trading', () => {
  it('requires authentication before anything else', async () => {
    const response = await request(app).post('/api/trade/buy').send({ ticker: 'AAPL', quantity: 1 });
    expect(response.status).toBe(401);
  });

  it('rejects a quantity the old parser would have silently changed', async () => {
    const response = await request(app)
      .post('/api/trade/buy')
      .set('Authorization', `Bearer ${tokenFor(1)}`)
      .send({ ticker: 'AAPL', quantity: '1e3' });

    expect(response.status).toBe(400);
    expect(response.body.details).toContain('"quantity" must be a positive whole number');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('watchlist', () => {
  it('rejects a malformed ticker before touching the database', async () => {
    const response = await request(app)
      .post('/api/watchlist')
      .set('Authorization', `Bearer ${tokenFor(1)}`)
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
