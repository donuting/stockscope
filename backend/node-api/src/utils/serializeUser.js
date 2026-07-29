// Never send passwordHash back to the client.
export function toPublicUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    cashBalance: user.cashBalance,
    simDate: user.simDate,
  };
}
