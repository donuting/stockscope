import express from 'express';
import cors from 'cors';
import stockRoutes from './routes/stockRoute.js';
import portfolioRoutes from './routes/portfolioRoute.js';
import tradeRoutes from './routes/tradeRoute.js';
import authRoutes from './routes/authRoute.js';
import simulatorRoutes from './routes/simulatorRoute.js';
import watchlistRoutes from './routes/watchlistRoute.js';
import { buildApiOverview } from './data/apiInfo.js';

const app = express();
const PORT = process.env.PORT || 8000;

// Enable CORS for your React frontend (typically runs on port 5173 or 3000)
app.use(cors());
app.use(express.json());

// API Routes
app.use('/api/stocks', stockRoutes);
app.use('/api/portfolio', portfolioRoutes);
app.use('/api/trade', tradeRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/simulator', simulatorRoutes);
app.use('/api/watchlist', watchlistRoutes);

app.get('/', (req, res) => {
  res.json(buildApiOverview(PORT));
});

app.get('/api', (req, res) => {
  res.json(buildApiOverview(PORT));
});

// Catch anything that didn't match a route above
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
});

// Centralized error handler — catches anything passed to next(err)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: 'Internal server error' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running smoothly on http://localhost:${PORT}`);
});
