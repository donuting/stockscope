/** Registration and login payloads. Each validator returns a list of problems, empty when valid. */
import { validateStartDate } from './simulatorValidator.js';

// Exported for the frontend's drift test, which keeps its copies of these rules in step.
export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 32;
export const PASSWORD_MIN_LENGTH = 8;
export const EMAIL_MAX_LENGTH = 254;

const USERNAME_PATTERN = /^[A-Za-z0-9_.-]+$/;
// bcrypt silently ignores everything past 72 bytes, so longer passwords are refused rather than truncated.
const PASSWORD_MAX_BYTES = 72;
// Deliberately permissive: truly validating an address means sending to it.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function usernameErrors(username) {
  const isRightLength =
    typeof username === 'string' && username.length >= USERNAME_MIN_LENGTH && username.length <= USERNAME_MAX_LENGTH;
  if (!isRightLength) return [`"username" must be ${USERNAME_MIN_LENGTH}-${USERNAME_MAX_LENGTH} characters`];
  return USERNAME_PATTERN.test(username)
    ? []
    : ['"username" may only contain letters, digits, underscores, dots, and hyphens'];
}

function passwordErrors(password) {
  if (typeof password !== 'string' || password.length < PASSWORD_MIN_LENGTH) {
    return [`"password" must be at least ${PASSWORD_MIN_LENGTH} characters`];
  }
  return Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES
    ? [`"password" must be at most ${PASSWORD_MAX_BYTES} bytes`]
    : [];
}

export function validateRegisterPayload({ username, email, password, startDate }) {
  const isValidEmail = typeof email === 'string' && email.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(email);
  return [
    ...usernameErrors(username),
    ...(isValidEmail ? [] : ['"email" must be a valid email address']),
    ...passwordErrors(password),
    ...validateStartDate(startDate),
  ];
}

// Registration's rules aren't applied here, so accounts that predate them can still log in.
export function validateLoginPayload({ username, password }) {
  return [
    ...(typeof username === 'string' && username.trim() ? [] : ['"username" is required']),
    ...(typeof password === 'string' && password ? [] : ['"password" is required']),
  ];
}
