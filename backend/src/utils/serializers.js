/**
 * What a row looks like in a response. Allowlists, so a new column (or passwordHash)
 * can't reach a client just by existing. Decimal columns go out as plain numbers.
 */
export const toPublicUser = ({ id, username, email, cashBalance, simDate }) => ({
  id,
  username,
  email,
  cashBalance: Number(cashBalance),
  simDate,
});

export const toPublicTransaction = ({ id, ticker, side, quantity, price, total, realizedPnl, simDate }) => ({
  id,
  ticker,
  side,
  quantity,
  price,
  total: Number(total),
  realizedPnl: realizedPnl == null ? null : Number(realizedPnl),
  simDate,
});
