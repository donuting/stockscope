import { describe, expect, it, vi } from 'vitest';
import { parseCsv } from '../src/utils/csv.js';
import { addDaysUTC, parseDateOnly, toDateOnlyString } from '../src/utils/dates.js';
import { isValidTicker, normalizeTicker, toWholeNumber } from '../src/utils/stocks.js';
import { createCache } from '../src/utils/cacheUtils.js';
import { toPublicTransaction, toPublicUser } from '../src/utils/serializers.js';
import { roundToCents } from '../src/utils/money.js';

describe('parseCsv', () => {
  it('keeps quoted commas and newlines inside one field', () => {
    const csv = 'Symbol,Security\r\nFDX,"FedEx\nCorp"\nHON,"Honeywell, Inc."\n';
    expect(parseCsv(csv)).toEqual([
      { Symbol: 'FDX', Security: 'FedEx\nCorp' },
      { Symbol: 'HON', Security: 'Honeywell, Inc.' },
    ]);
  });

  it('unescapes doubled quotes and skips blank lines', () => {
    expect(parseCsv('a\n\n"say ""hi"""\n')).toEqual([{ a: 'say "hi"' }]);
  });

  it('returns nothing for empty input', () => {
    expect(parseCsv('')).toEqual([]);
  });
});

describe('dates', () => {
  it('adds days in UTC regardless of the server time zone', () => {
    expect(toDateOnlyString(addDaysUTC(new Date('2020-03-07'), 7))).toBe('2020-03-14');
  });

  it('parses only real YYYY-MM-DD dates', () => {
    expect(toDateOnlyString(parseDateOnly('2020-01-02'))).toBe('2020-01-02');
    expect(parseDateOnly('2020-02-31')).toBeNull();
    expect(parseDateOnly('Jan 5 2020')).toBeNull();
    expect(parseDateOnly(['2020-01-01', '2021-01-01'])).toBeNull();
    expect(parseDateOnly(undefined)).toBeNull();
  });
});

describe('ticker and quantity helpers', () => {
  it('normalizes tickers', () => {
    expect(normalizeTicker('  brk-b ')).toBe('BRK-B');
    expect(normalizeTicker(undefined)).toBe('');
  });

  it('validates ticker shape', () => {
    expect(isValidTicker('aapl')).toBe(true);
    expect(isValidTicker("AAPL'; DROP TABLE Stock;--")).toBe(false);
    expect(isValidTicker(123)).toBe(false);
  });

  it('parses whole numbers strictly', () => {
    expect(toWholeNumber('42')).toBe(42);
    expect(toWholeNumber(42)).toBe(42);
    expect(toWholeNumber('1e3')).toBeNull();
    expect(toWholeNumber('4.2')).toBeNull();
    expect(toWholeNumber(Number.MAX_VALUE)).toBeNull();
  });
});

describe('createCache', () => {
  it('expires entries after the TTL', () => {
    vi.useFakeTimers();
    const cache = createCache(1000, 10);
    cache.set('k', 'v');
    expect(cache.get('k')).toBe('v');
    vi.advanceTimersByTime(1001);
    expect(cache.get('k')).toBeNull();
    vi.useRealTimers();
  });

  it('evicts the oldest entry past its size cap', () => {
    const cache = createCache(1000, 2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    expect(cache.get('a')).toBeNull();
    expect(cache.get('b')).toBe(2);
    expect(cache.get('c')).toBe(3);
  });
});

describe('serializers', () => {
  it('never includes the password hash or unknown columns', () => {
    const user = toPublicUser({
      id: 1,
      username: 'u',
      email: 'e@x.co',
      cashBalance: 5,
      simDate: new Date(),
      passwordHash: '$2b$secret',
      someFutureColumn: 'internal',
    });

    expect(user).not.toHaveProperty('passwordHash');
    expect(user).not.toHaveProperty('someFutureColumn');
    expect(Object.keys(user).sort()).toEqual(['cashBalance', 'email', 'id', 'simDate', 'username']);
  });

  it('sends decimal columns as numbers, keeping a missing P&L null', () => {
    expect(toPublicUser({ cashBalance: '99999.50' }).cashBalance).toBe(99999.5);
    expect(toPublicTransaction({ total: '300.10', realizedPnl: null })).toMatchObject({ total: 300.1, realizedPnl: null });
    expect(toPublicTransaction({ total: '300.10', realizedPnl: '-12.25' }).realizedPnl).toBe(-12.25);
  });
});

describe('roundToCents', () => {
  it('rounds a trade total to whole cents', () => {
    expect(roundToCents(10.123 * 3)).toBe(30.37);
    expect(roundToCents(0.1 + 0.2)).toBe(0.3);
  });
});
