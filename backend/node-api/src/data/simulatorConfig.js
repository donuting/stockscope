// Single source of truth for the simulator's timeline. Both the backfill
// script and registerUser (which sets each new user's starting simDate)
// import from here — change the range in exactly one place.

// Data collection starts earlier than SIMULATOR_START_DATE purely to
// have trailing history available — e.g. so a chart of "the last 30
// trading days" has something to show even for a user sitting right at
// the earliest selectable start date. Users never see or select this
// date directly.
export const DATA_START_DATE = new Date('2014-12-01');

// Jan 2, 2015 — the first NYSE trading day of the simulator's selectable
// range. Has a real prior-day close to compare against (Dec 31, 2014,
// via DATA_START_DATE above), so a fresh account's day-one change isn't
// blank.
export const SIMULATOR_START_DATE = new Date('2015-01-02');
export const SIMULATOR_END_DATE = new Date('2025-12-31');

// Must match the @default(100000) on User.cashBalance in schema.prisma —
// used when resetting a simulation, since Prisma's schema default only
// applies on insert, not on an explicit update.
export const DEFAULT_CASH_BALANCE = 100000;

export const SP500_CONSTITUENTS_URL =
  'https://raw.githubusercontent.com/datasets/s-and-p-500-companies/master/data/constituents.csv';