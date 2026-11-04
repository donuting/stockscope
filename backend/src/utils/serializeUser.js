/** An allowlist, so a new column (or passwordHash) can't reach a response just by existing. */
export const toPublicUser = ({ id, username, email, cashBalance, simDate }) => ({
  id,
  username,
  email,
  cashBalance,
  simDate,
});
