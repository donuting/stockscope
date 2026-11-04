/** Builds the Express app. server.js starts it; tests import it without binding a port. */
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config/env.js';
import stockRoutes from './routes/stockRoute.js';
import portfolioRoutes from './routes/portfolioRoute.js';
import tradeRoutes from './routes/tradeRoute.js';
import authRoutes from './routes/authRoute.js';
import simulatorRoutes from './routes/simulatorRoute.js';
import watchlistRoutes from './routes/watchlistRoute.js';
import { API_OVERVIEW } from './data/apiInfo.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimiters.js';

// Every legitimate payload is a handful of short fields.
const MAX_BODY_SIZE = '10kb';

export function createApp() {
  const app = express();

  app.set('trust proxy', config.trustProxy);
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins.includes('*') ? true : config.corsOrigins }));
  app.use('/api', apiLimiter);
  app.use(express.json({ limit: MAX_BODY_SIZE }));

  const overview = (req, res) => res.json(API_OVERVIEW);
  app.get('/', overview);
  app.get('/api', overview);

  app.use('/api/stocks', stockRoutes);
  app.use('/api/portfolio', portfolioRoutes);
  app.use('/api/trade', tradeRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/simulator', simulatorRoutes);
  app.use('/api/watchlist', watchlistRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
