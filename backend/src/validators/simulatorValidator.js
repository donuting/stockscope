import { SIMULATOR_START_DATE, SIMULATOR_END_DATE } from '../data/simulatorConfig.js';

export function validateStartDate(startDate, { required = false } = {}) {
  const errors = [];
  const isEmpty = startDate === undefined || startDate === null || startDate === '';

  if (isEmpty) {
    if (required) {
      errors.push('"startDate" is required');
    }
    return { valid: errors.length === 0, errors };
  }

  const parsedDate = new Date(startDate);

  if (Number.isNaN(parsedDate.getTime())) {
    errors.push('"startDate" must be a valid date');
  } else if (parsedDate < SIMULATOR_START_DATE || parsedDate > SIMULATOR_END_DATE) {
    errors.push(
      `"startDate" must be between ${SIMULATOR_START_DATE.toISOString().slice(0, 10)} and ${SIMULATOR_END_DATE.toISOString().slice(0, 10)}`
    );
  }

  return { valid: errors.length === 0, errors };
}
