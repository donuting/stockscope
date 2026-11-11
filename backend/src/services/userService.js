import { unauthorized } from '../utils/httpErrors.js';

/** Takes the client as an argument so it also works on a transactional client. */
export async function getUserOrThrow(client, userId) {
  const user = await client.user.findUnique({ where: { id: userId } });
  if (!user) throw unauthorized('This account no longer exists. Please log in again.');
  return user;
}

/**
 * Locks the account's row until the transaction ends, then reads it. Every write to an
 * account's cash, holdings or simDate starts here, so they run one at a time per account.
 */
export async function lockUserOrThrow(client, userId) {
  await client.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
  return getUserOrThrow(client, userId);
}
