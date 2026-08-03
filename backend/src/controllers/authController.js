import { prisma } from '../utils/database.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { validateRegisterPayload, validateLoginPayload } from '../validators/authValidator.js';
import { SIMULATOR_START_DATE } from '../data/simulatorConfig.js';
import { toPublicUser } from '../utils/serializeUser.js';
import { getUserOrThrow } from '../services/userService.js';


const SALT_ROUNDS = 10;
const TOKEN_EXPIRY = '7d';

function signToken(user) {
  return jwt.sign({ userId: user.id, username: user.username }, process.env.JWT_SECRET, {
    expiresIn: TOKEN_EXPIRY,
  });
}

export const registerUser = async (req, res) => {
  const { valid, errors } = validateRegisterPayload(req.body);

  if (!valid) {
    return res.status(400).json({ error: 'Invalid registration payload', details: errors });
  }

  const { username, email, password, startDate } = req.body;

  try {
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const requestedDate = startDate ? new Date(startDate) : SIMULATOR_START_DATE;

    // The user might pick a weekend or market holiday, neither of which
    // has a PriceHistory row — snap forward to the nearest date that
    // actually exists in the dataset rather than erroring.
    const tradingDay = await prisma.priceHistory.findFirst({
      where: { date: { gte: requestedDate } },
      orderBy: { date: 'asc' },
      select: { date: true },
    });

    const simDate = tradingDay?.date ?? SIMULATOR_START_DATE;

    const user = await prisma.user.create({
      data: { username, email, passwordHash, simDate },
    });
    const token = signToken(user);

    res.status(201).json({ token, user: toPublicUser(user) });
  } catch (error) {
    if (error.code === 'P2002') {
      // Prisma unique constraint violation — username or email already taken
      return res.status(409).json({ error: 'Username or email is already taken' });
    }

    console.error('Failed to register user:', error);
    res.status(500).json({ error: 'Failed to register user' });
  }
};

export const loginUser = async (req, res) => {
  const { valid, errors } = validateLoginPayload(req.body);

  if (!valid) {
    return res.status(400).json({ error: 'Invalid login payload', details: errors });
  }

  const { username, password } = req.body;

  try {
    const user = await prisma.user.findUnique({ where: { username } });

    // Same generic message whether the username or the password was
    // wrong — don't give an attacker a way to tell which one they got right.
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const token = signToken(user);
    res.json({ token, user: toPublicUser(user) });
  } catch (error) {
    console.error('Failed to log in user:', error);
    res.status(500).json({ error: 'Failed to log in' });
  }
};

// GET /api/auth/me — req.userId comes from the authenticate middleware,
// which already rejects a missing/invalid/expired token with a 401
// before this ever runs. getUserOrThrow separately covers the case of a
// *valid* token whose user row no longer exists (e.g. a stale token
// after a dev DB reset), surfacing that as a 404 instead of a crash.
//
// This exists so a client that only has a possibly-stale cached user
// (e.g. a new tab reading localStorage) can re-sync with whatever is
// actually in the DB — most importantly simDate, which drifts whenever
// another tab/session advances the simulation.
export const getCurrentUser = async (req, res) => {
  try {
    const user = await getUserOrThrow(prisma, req.userId);
    res.json({ user: toPublicUser(user) });
  } catch (error) {
    const status = error.status || 500;
    const message = status === 500 ? 'Failed to fetch current user' : error.message;
    console.error('Failed to fetch current user:', error);
    res.status(status).json({ error: message });
  }
};
