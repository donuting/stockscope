/** Simulator start dates and clock jumps. Validators return a list of problems, empty when valid. */
import { MAX_JUMP_DAYS, SIMULATOR_START_DATE, SIMULATOR_END_DATE } from '../config/simulator.js';
import { parseDateOnly, toDateOnlyString } from '../utils/dates.js';
import { toWholeNumber } from '../utils/stocks.js';
import { isMissing } from './common.js';

export function validateStartDate(startDate, { required = false } = {}) {
  if (isMissing(startDate)) return required ? ['"startDate" is required'] : [];

  const parsed = parseDateOnly(startDate);
  if (!parsed) return ['"startDate" must be a valid YYYY-MM-DD date'];

  if (parsed >= SIMULATOR_START_DATE && parsed <= SIMULATOR_END_DATE) return [];
  const [start, end] = [SIMULATOR_START_DATE, SIMULATOR_END_DATE].map(toDateOnlyString);
  return [`"startDate" must be between ${start} and ${end}`];
}

export const validateResetPayload = ({ startDate }) => validateStartDate(startDate, { required: true });

/** `days` may be left out, which advances one day. */
export function validateAdvancePayload({ days }) {
  if (isMissing(days)) return [];
  const parsed = toWholeNumber(days);
  return parsed >= 1 && parsed <= MAX_JUMP_DAYS ? [] : [`"days" must be a whole number from 1 to ${MAX_JUMP_DAYS}`];
}
