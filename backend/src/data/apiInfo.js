const sampleStocks = [
  { ticker: 'AAPL', price: 182.52, high: 184.1, low: 180.77, volume: 58234000, delta: 1.45 },
  { ticker: 'NVDA', price: 875.12, high: 882.4, low: 861.2, volume: 39122000, delta: 4.21 },
  { ticker: 'TSLA', price: 171.05, high: 174.9, low: 168.44, volume: 44118000, delta: -2.18 },
];

export function buildApiOverview(port) {
  return {
    message: 'StockScope simulator API is live!',
    status: 'ok',
    service: 'stockscope-node-api',
    version: '1.0.0',
    port: Number(port),
    description: 'Express API for SQL Server-backed stock simulation, portfolios, and trade history through Prisma.',
    routes: [
      { method: 'GET', path: '/', description: 'Basic API status and example payload' },
      { method: 'GET', path: '/api/stocks', description: 'Fetch stored stock records' },
      { method: 'GET', path: '/api/stocks/market-movers', description: 'Top gainers and losers over the recent window (public)' },
      { method: 'GET', path: '/api/stocks/:ticker/analysis', description: 'Returns, 52-week range, and current stats for one ticker (public)' },
      { method: 'POST', path: '/api/stocks', description: 'Create or update a stock record' },
      { method: 'POST', path: '/api/auth/register', description: 'Create a new account (max 1 per IP per 24h)' },
      { method: 'POST', path: '/api/auth/login', description: 'Exchange credentials for a JWT' },
      { method: 'GET', path: '/api/portfolio', description: 'Fetch the authenticated user\'s portfolio and net worth (requires Bearer token)' },
      { method: 'POST', path: '/api/trade/buy', description: 'Execute a buy order for the authenticated user (requires Bearer token)' },
      { method: 'POST', path: '/api/trade/sell', description: 'Execute a sell order for the authenticated user (requires Bearer token)' },
      { method: 'POST', path: '/api/simulator/next-day', description: "Advance the authenticated user's simDate to the next trading day (requires Bearer token)" },
      { method: 'POST', path: '/api/simulator/reset', description: 'Restart the simulation at a new start date, wiping holdings/transactions (requires Bearer token)' },
      { method: 'GET', path: '/api/simulator/stats', description: 'Aggregate community stats: total trades and total days simulated (public)' },
    ],
    sampleData: sampleStocks,
  };
}