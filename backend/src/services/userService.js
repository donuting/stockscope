import { notFound } from '../utils/httpErrors.js';

/** Takes the client as an argument so it also works on a transactional client. */
export async function getUserOrThrow(client, userId) {
  const user = await client.user.findUnique({ where: { id: userId } });
  if (!user) throw notFound('User not found. Please log in again.');
  return user;
}
