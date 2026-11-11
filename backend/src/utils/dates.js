/**
 * Date helpers, all in UTC. simDate and PriceHistory.date are date-only values that
 * Prisma returns pinned to midnight UTC, so local-time arithmetic (getDate/setDate)
 * shifts them by the server's offset and can land a query on the wrong trading day.
 */
const MS_PER_DAY = 24 * 60 * 60 * 1000;
// Date-only, because other formats parse in the server's local time zone.
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const addDaysUTC = (date, days) => new Date(date.getTime() + days * MS_PER_DAY);

export const startOfYearUTC = (date) => new Date(Date.UTC(date.getUTCFullYear(), 0, 1));

export const daysBetweenUTC = (from, to) => Math.round((to - from) / MS_PER_DAY);

export const toDateOnlyString = (date) => date.toISOString().slice(0, 10);

/** Parses a YYYY-MM-DD string. Null for anything else, including dates like Feb 31 that JS rolls over. */
export function parseDateOnly(value) {
  if (typeof value !== 'string' || !DATE_ONLY_PATTERN.test(value)) return null;
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime()) && toDateOnlyString(parsed) === value ? parsed : null;
}
