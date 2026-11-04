/** Registration, login, and re-fetching the current user. */
import bcrypt from 'bcryptjs';
import { prisma } from '../utils/database.js';
import { SIMULATOR_START_DATE } from '../data/simulatorConfig.js';
import { toPublicUser } from '../utils/serializeUser.js';
import { signToken } from '../utils/tokens.js';
import { getUserOrThrow } from '../services/userService.js';
import { findTradingDayOnOrAfter } from '../services/pricingService.js';
import { conflictOnUniqueViolation, createHttpError } from '../utils/httpErrors.js';

const SALT_ROUNDS = 10;

// Compared against when a username doesn't exist, so a miss costs the same bcrypt work as a wrong
// password and response time doesn't reveal which usernames exist. A literal, to keep startup fast.
const DUMMY_PASSWORD_HASH = '$2b$10$vVOw37B63v7MGCZZvgEY7es3ydQmQUtwdjgtyu2PHvG53YUFO0bX2';

const sessionFor = (user) => ({ token: signToken(user), user: toPublicUser(user) });

export const registerUser = async (req, res) => {
  const { username, email, password, startDate } = req.body;

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const requestedDate = startDate ? new Date(startDate) : SIMULATOR_START_DATE;
  const simDate = (await findTradingDayOnOrAfter(requestedDate)) ?? SIMULATOR_START_DATE;

  const user = await prisma.user
    .create({ data: { username, email, passwordHash, simDate } })
    .catch(conflictOnUniqueViolation('Username or email is already taken'));

  res.status(201).json(sessionFor(user));
};

export const loginUser = async (req, res) => {
  const { username, password } = req.body;

  const user = await prisma.user.findUnique({ where: { username } });
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

  if (!user || !passwordMatches) throw createHttpError(401, 'Invalid username or password');

  res.json(sessionFor(user));
};

export const getCurrentUser = async (req, res) => {
  res.json({ user: toPublicUser(await getUserOrThrow(prisma, req.userId)) });
};
