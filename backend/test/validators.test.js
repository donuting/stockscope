import { describe, expect, it } from 'vitest';
import { validateLoginPayload, validateRegisterPayload } from '../src/validators/authValidator.js';
import { validateStockPayload } from '../src/validators/stockValidator.js';
import { validateTradePayload } from '../src/validators/tradeValidator.js';
import { validateAdvancePayload, validateResetPayload, validateStartDate } from '../src/validators/simulatorValidator.js';

const validRegistration = {
  username: 'trader_01',
  email: 'trader@example.com',
  password: 'correct horse',
};

describe('validateRegisterPayload', () => {
  it('accepts a well-formed payload', () => {
    expect(validateRegisterPayload(validRegistration)).toEqual([]);
  });

  it('reports every problem in one pass', () => {
    expect(validateRegisterPayload({ username: 'ab', email: 'nope', password: 'short' })).toHaveLength(3);
  });

  it.each([
    ['contains a space', 'two words'],
    ['contains markup', '<script>'],
    ['is too long', 'a'.repeat(33)],
  ])('rejects a username that %s', (_label, username) => {
    expect(validateRegisterPayload({ ...validRegistration, username })).not.toEqual([]);
  });

  it('rejects non-string fields instead of coercing them', () => {
    expect(validateRegisterPayload({ username: ['abc'], email: {}, password: 12345678 })).toHaveLength(3);
  });

  it('rejects a password longer than the 72 bytes bcrypt actually reads', () => {
    expect(validateRegisterPayload({ ...validRegistration, password: 'a'.repeat(72) })).toEqual([]);
    expect(validateRegisterPayload({ ...validRegistration, password: 'a'.repeat(73) })).not.toEqual([]);
  });

  it('counts the password limit in bytes, not characters', () => {
    // 20 emoji = 20 characters but 80 bytes in UTF-8.
    const password = '😀'.repeat(20);
    expect(validateRegisterPayload({ ...validRegistration, password })).not.toEqual([]);
  });

  it('rejects an over-long email address', () => {
    const email = `${'a'.repeat(250)}@x.co`;
    expect(validateRegisterPayload({ ...validRegistration, email })).not.toEqual([]);
  });

  it('validates an optional start date against the dataset range', () => {
    expect(validateRegisterPayload({ ...validRegistration, startDate: '2020-06-01' })).toEqual([]);
    expect(validateRegisterPayload({ ...validRegistration, startDate: '1999-01-01' })).not.toEqual([]);
  });
});

describe('validateLoginPayload', () => {
  it('requires both fields', () => {
    expect(validateLoginPayload({})).toEqual([
      '"username" is required',
      '"password" is required',
    ]);
  });

  it('does not apply registration rules, so older accounts can still log in', () => {
    expect(validateLoginPayload({ username: 'has space', password: 'x' })).toEqual([]);
  });
});

describe('validateTradePayload', () => {
  const order = { ticker: 'AAPL', quantity: 1, simDate: '2020-01-02' };

  it.each([5, '5', 1_000_000])('accepts quantity %j', (quantity) => {
    expect(validateTradePayload({ ...order, quantity })).toEqual([]);
  });

  it.each([0, -1, '-1', 1.5, '1e3', '12abc', ' 7 ', '', null, true, [3], 1_000_001])(
    'rejects quantity %j',
    (quantity) => {
      expect(validateTradePayload({ ...order, quantity })).not.toEqual([]);
    }
  );

  it.each(['', '   ', 'NOT A TICKER', 'ABCDEFGHIJK', { $ne: null }])('rejects ticker %j', (ticker) => {
    expect(validateTradePayload({ ...order, ticker })).not.toEqual([]);
  });

  it('accepts share-class tickers', () => {
    expect(validateTradePayload({ ...order, ticker: 'BRK-B' })).toEqual([]);
  });

  it.each([undefined, '', '01/02/2020', '2020-02-31', 1577923200000])('rejects simDate %j', (simDate) => {
    expect(validateTradePayload({ ...order, simDate })).not.toEqual([]);
  });
});

describe('validateStockPayload', () => {
  it('needs only a ticker now that the roster holds no prices', () => {
    expect(validateStockPayload({ ticker: 'MSFT' })).toEqual([]);
  });

  it('ignores the old price fields rather than requiring them', () => {
    expect(validateStockPayload({ ticker: 'MSFT', price: 'not a number' })).toEqual([]);
  });

  it('type-checks name and sector when present', () => {
    expect(validateStockPayload({ ticker: 'MSFT', name: 42 })).not.toEqual([]);
    expect(validateStockPayload({ ticker: 'MSFT', sector: 'x'.repeat(201) })).not.toEqual([]);
  });
});

describe('simulator start dates', () => {
  it('is optional unless required', () => {
    expect(validateStartDate(undefined)).toEqual([]);
    expect(validateResetPayload({})).not.toEqual([]);
  });

  it('rejects unparseable and out-of-range dates', () => {
    expect(validateStartDate('banana')).not.toEqual([]);
    expect(validateStartDate('Jan 5 2020')).not.toEqual([]);
    expect(validateStartDate(1577836800000)).not.toEqual([]);
    expect(validateStartDate('2030-01-01')).not.toEqual([]);
  });
});

describe('validateAdvancePayload', () => {
  it('lets days default, and accepts whole numbers in range', () => {
    expect(validateAdvancePayload({})).toEqual([]);
    expect(validateAdvancePayload({ days: 30 })).toEqual([]);
    expect(validateAdvancePayload({ days: '365' })).toEqual([]);
  });

  it.each([0, -5, 1.5, 'abc', 3651, [7]])('rejects days %j rather than silently advancing one', (days) => {
    expect(validateAdvancePayload({ days })).not.toEqual([]);
  });
});
