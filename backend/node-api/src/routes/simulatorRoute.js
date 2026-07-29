import express from 'express';
import simulatorController from '../controllers/simulatorController.js';
import { authenticate } from '../middleware/authenticate.js';

const router = express.Router();

// POST /api/simulator/next-day - Advance the authenticated user's simDate
// to the next available trading day
router.post('/next-day', authenticate, simulatorController.advanceSimDate);

// POST /api/simulator/reset - Restart the simulation at a new start date,
// wiping current holdings/transactions and restoring starting cash
router.post('/reset', authenticate, simulatorController.resetSimulation);

// GET /api/simulator/stats - Public aggregate stats (total trades, total days simulated)
router.get('/stats', simulatorController.getSimulatorStats);

export default router;