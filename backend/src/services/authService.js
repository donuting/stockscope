/** Creating accounts and checking credentials. */
import bcrypt from 'bcryptjs';
import { prisma } from '../utils/database.js';
import { SIMULATOR_START_DATE } from '../config/simulator.js';
import { findTradingDayOnOrAfter } from './pricingService.js';
import { addDaysUTC } from '../utils/dates.js';
import { conflictOnUniqueViolation, tooManyRequests, unauthorized } from '../utils/httpErrors.js';

const SALT_ROUNDS = 10;

// Compared against when a username doesn't exist, so a miss costs the same bcrypt work as a wrong
// password and response time doesn't reveal which usernames exist. A literal, to keep startup fast.
const DUMMY_PASSWORD_HASH = '$2b$10$vVOw37B63v7MGCZZvgEY7es3ydQmQUtwdjgtyu2PHvG53YUFO0bX2';

// Site-wide and counted in the database, so it still holds when the per-IP limits are
// sidestepped with many addresses or cleared by a restart.
const MAX_SIGNUPS_PER_DAY = 200;

export async function registerUser({ username, email, password, startDate }) {
  const signupsToday = await prisma.user.count({ where: { createdAt: { gte: addDaysUTC(new Date(), -1) } } });
  if (signupsToday >= MAX_SIGNUPS_PER_DAY) {
    throw tooManyRequests('Sign-ups are paused for today. Please try again tomorrow.');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const simDate = (await findTradingDayOnOrAfter(startDate ?? SIMULATOR_START_DATE)) ?? SIMULATOR_START_DATE;

  return prisma.user
    .create({ data: { username, email, passwordHash, simDate } })
    .catch(conflictOnUniqueViolation('Username or email is already taken'));
}

export async function verifyCredentials(username, password) {
  const user = await prisma.user.findUnique({ where: { username } });
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

  if (!user || !passwordMatches) throw unauthorized('Invalid username or password');
  return user;
}
