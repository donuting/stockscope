import { describe, expect, it, vi } from 'vitest';
import { parseCsv } from '../src/utils/csv.js';
import { addDaysUTC, parseAsOf, toDateOnlyString } from '../src/utils/dates.js';
import { isValidTicker, normalizeTicker, toWholeNumber } from '../src/utils/stocks.js';
import { createCache } from '../src/utils/cacheUtils.js';
import { toPublicUser } from '../src/utils/serializeUser.js';
import { DATA_START_DATE, SIMULATOR_END_DATE } from '../src/data/simulatorConfig.js';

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

  it('falls back to the dataset end for missing, invalid, or repeated asOf', () => {
    expect(parseAsOf(undefined)).toBe(SIMULATOR_END_DATE);
    expect(parseAsOf('not-a-date')).toBe(SIMULATOR_END_DATE);
    expect(parseAsOf(['2020-01-01', '2021-01-01'])).toBe(SIMULATOR_END_DATE);
    expect(toDateOnlyString(parseAsOf('2020-01-02'))).toBe('2020-01-02');
  });

  it('clamps asOf to the dataset, keeping client input inside the dataset', () => {
    expect(parseAsOf('2999-01-01')).toBe(SIMULATOR_END_DATE);
    expect(parseAsOf('0001-01-01')).toBe(DATA_START_DATE);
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

describe('toPublicUser', () => {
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
});
