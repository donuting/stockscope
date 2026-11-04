/** Simulator start dates. Validators return a list of problems, empty when valid. */
import { SIMULATOR_START_DATE, SIMULATOR_END_DATE } from '../data/simulatorConfig.js';
import { toDateOnlyString } from '../utils/dates.js';

// Date-only, because other formats parse in the server's local time zone.
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function validateStartDate(startDate, { required = false } = {}) {
  if (startDate === undefined || startDate === null || startDate === '') {
    return required ? ['"startDate" is required'] : [];
  }

  const parsed = typeof startDate === 'string' && DATE_ONLY_PATTERN.test(startDate) ? new Date(startDate) : null;
  if (!parsed || Number.isNaN(parsed.getTime())) return ['"startDate" must be a valid YYYY-MM-DD date'];

  if (parsed >= SIMULATOR_START_DATE && parsed <= SIMULATOR_END_DATE) return [];
  const [start, end] = [SIMULATOR_START_DATE, SIMULATOR_END_DATE].map(toDateOnlyString);
  return [`"startDate" must be between ${start} and ${end}`];
}

export const validateResetPayload = ({ startDate }) => validateStartDate(startDate, { required: true });
