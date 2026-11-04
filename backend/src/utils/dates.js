/**
 * Date helpers, all in UTC. simDate and PriceHistory.date are date-only values that
 * Prisma returns pinned to midnight UTC, so local-time arithmetic (getDate/setDate)
 * shifts them by the server's offset and can land a query on the wrong trading day.
 */
import { DATA_START_DATE, SIMULATOR_END_DATE } from '../data/simulatorConfig.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const addDaysUTC = (date, days) => new Date(date.getTime() + days * MS_PER_DAY);

export const startOfYearUTC = (date) => new Date(Date.UTC(date.getUTCFullYear(), 0, 1));

export const daysBetweenUTC = (from, to) => Math.round((to - from) / MS_PER_DAY);

export const toDateOnlyString = (date) => date.toISOString().slice(0, 10);

/**
 * Parses the `asOf` query param, falling back to the dataset's end, which is what a
 * guest should see. It's clamped to the dataset so client input can't reach the
 * database as an out-of-range date or fill the cache with keys that mean nothing.
 */
export function parseAsOf(rawAsOf) {
  const parsed = typeof rawAsOf === 'string' ? new Date(rawAsOf) : SIMULATOR_END_DATE;
  if (Number.isNaN(parsed.getTime()) || parsed > SIMULATOR_END_DATE) return SIMULATOR_END_DATE;
  return parsed < DATA_START_DATE ? DATA_START_DATE : parsed;
}
