import { validateStartDate } from './simulatorValidator.js';

const USERNAME_MIN_LENGTH = 3;
const PASSWORD_MIN_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegisterPayload(body = {}) {
  const errors = [];
  const { username, email, password, startDate } = body;

  if (typeof username !== 'string' || username.trim().length < USERNAME_MIN_LENGTH) {
    errors.push(`"username" must be at least ${USERNAME_MIN_LENGTH} characters`);
  }

  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email)) {
    errors.push('"email" must be a valid email address');
  }

  if (typeof password !== 'string' || password.length < PASSWORD_MIN_LENGTH) {
    errors.push(`"password" must be at least ${PASSWORD_MIN_LENGTH} characters`);
  }

  // startDate is optional here — registerUser falls back to
  // SIMULATOR_START_DATE when it's not provided.
  const startDateResult = validateStartDate(startDate, { required: false });
  errors.push(...startDateResult.errors);

  return { valid: errors.length === 0, errors };
}

export function validateLoginPayload(body = {}) {
  const errors = [];
  const { username, password } = body;

  if (typeof username !== 'string' || username.trim().length === 0) {
    errors.push('"username" is required');
  }

  if (typeof password !== 'string' || password.length === 0) {
    errors.push('"password" is required');
  }

  return { valid: errors.length === 0, errors };
}
