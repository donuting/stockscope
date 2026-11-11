/**
 * The simulator's timeline, starting conditions and limits. The frontend mirrors
 * some of these in src/utils/constants.js, and its tests fail if the two drift.
 */

// Before the selectable range, so charts have trailing history on the earliest start date.
export const DATA_START_DATE = new Date('2014-12-01');
export const SIMULATOR_START_DATE = new Date('2015-01-02');
// The last trading day in the dataset, which is also the date guests see.
export const SIMULATOR_END_DATE = new Date('2025-12-30');

// Must match @default on User.cashBalance. Schema defaults don't apply to the update a reset does.
export const DEFAULT_CASH_BALANCE = 100000;

// Keeps an absurd order a clean 400 rather than an overflow in the database's 32-bit int column.
export const MAX_TRADE_QUANTITY = 1_000_000;

// About 10 years, which already exceeds the whole dataset.
export const MAX_JUMP_DAYS = 3650;

export const SP500_CONSTITUENTS_URL =
  'https://raw.githubusercontent.com/datasets/s-and-p-500-companies/master/data/constituents.csv';
