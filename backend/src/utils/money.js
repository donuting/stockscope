const CENTS_PER_DOLLAR = 100;

/** Cash moves in whole cents, matching the Decimal(14, 2) columns it is stored in. */
export const roundToCents = (amount) => Math.round(amount * CENTS_PER_DOLLAR) / CENTS_PER_DOLLAR;
