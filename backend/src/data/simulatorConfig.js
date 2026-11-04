/**
 * The simulator's timeline and starting conditions. The frontend mirrors the
 * start and end dates in src/utils/constants.js, so change both together.
 */

// Before the selectable range, so charts have trailing history on the earliest start date.
export const DATA_START_DATE = new Date('2014-12-01');
export const SIMULATOR_START_DATE = new Date('2015-01-02');
export const SIMULATOR_END_DATE = new Date('2025-12-31');

// Must match @default on User.cashBalance. Schema defaults don't apply to the update a reset does.
export const DEFAULT_CASH_BALANCE = 100000;

// About 10 years, which already exceeds the whole dataset.
export const MAX_JUMP_DAYS = 3650;

export const SP500_CONSTITUENTS_URL =
  'https://raw.githubusercontent.com/datasets/s-and-p-500-companies/master/data/constituents.csv';
