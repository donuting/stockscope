import { createHttpError } from '../utils/httpErrors.js';

// Every real user exists because they registered — nothing should
// implicitly create one. If a token's userId doesn't resolve to a row
// (e.g. a stale token after a dev DB reset), fail clearly instead of
// silently doing the wrong thing.
export const getUserOrThrow = async (client, userId) => {
  const user = await client.user.findUnique({ where: { id: userId } });

  if (!user) {
    throw createHttpError(404, 'User not found — please log in again');
  }

  return user;
};
