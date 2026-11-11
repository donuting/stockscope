/** Registration, login, and re-fetching the current user. */
import { prisma } from '../utils/database.js';
import { toPublicUser } from '../utils/serializers.js';
import { signToken } from '../utils/tokens.js';
import { parseDateOnly } from '../utils/dates.js';
import { getUserOrThrow } from '../services/userService.js';
import { registerUser, verifyCredentials } from '../services/authService.js';

const sessionFor = (user) => ({ token: signToken(user), user: toPublicUser(user) });

export const register = async (req, res) => {
  const { username, email, password, startDate } = req.body;
  const user = await registerUser({ username, email, password, startDate: parseDateOnly(startDate) });
  res.status(201).json(sessionFor(user));
};

export const login = async (req, res) => {
  res.json(sessionFor(await verifyCredentials(req.body.username, req.body.password)));
};

export const getCurrentUser = async (req, res) => {
  res.json({ user: toPublicUser(await getUserOrThrow(prisma, req.userId)) });
};
