/**
 * Served from `/` and `/api` as a health check and hand-maintained route index.
 * POST /api/stocks is left out on purpose: it's an admin route, usually disabled.
 */
const toRoutes = (rows) => rows.map(([method, path, description]) => ({ method, path, description }));

export const API_OVERVIEW = {
  message: 'StockScope simulator API is live!',
  status: 'ok',
  service: 'stockscope-node-api',
  version: '1.0.0',
  routes: {
    // Market data is priced at the caller's simDate when a token is sent, else at the dataset's latest date.
    public: toRoutes([
      ['GET', '/', 'Service status and route index'],
      ['GET', '/api/stocks', 'All tracked stocks with prices and daily change'],
      ['GET', '/api/stocks/market-movers', 'Top gainers and losers over the recent window'],
      ['GET', '/api/stocks/:ticker/analysis', 'Trailing returns, 52-week range, and current stats'],
      ['GET', '/api/stocks/:ticker/history', 'Daily close series over ?range'],
      ['GET', '/api/simulator/stats', 'Aggregate community stats: total trades and days simulated'],
      ['POST', '/api/auth/register', 'Create an account (1 per IP per 24h)'],
      ['POST', '/api/auth/login', 'Exchange credentials for a JWT'],
    ]),
    authenticated: toRoutes([
      ['GET', '/api/auth/me', 'The authoritative current user'],
      ['GET', '/api/portfolio', 'Holdings, totals, and net worth'],
      ['GET', '/api/portfolio/transactions', 'Recent trades in the current run, newest first'],
      ['POST', '/api/trade/buy', 'Buy at the simDate close; the body carries the simDate the order was priced at'],
      ['POST', '/api/trade/sell', 'Sell at the simDate close; the body carries the simDate the order was priced at'],
      ['POST', '/api/simulator/next-day', 'Advance simDate by `days`'],
      ['POST', '/api/simulator/reset', 'Restart at a new date, wiping holdings and transactions'],
      ['GET', '/api/watchlist', 'Watched tickers with current prices'],
      ['POST', '/api/watchlist', 'Add a ticker'],
      ['DELETE', '/api/watchlist/:ticker', 'Remove a ticker'],
    ]),
  },
};
