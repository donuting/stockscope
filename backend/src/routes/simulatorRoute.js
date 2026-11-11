/** /api/simulator: the simulated clock and public activity stats. */
import express from 'express';
import { advanceSimDate, resetSimulation, getSimulatorStats } from '../controllers/simulatorController.js';
import { validateAdvancePayload, validateResetPayload } from '../validators/simulatorValidator.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validate.js';

const router = express.Router();

router.post('/next-day', authenticate, validateBody(validateAdvancePayload, 'Invalid advance payload'), advanceSimDate);
router.post('/reset', authenticate, validateBody(validateResetPayload, 'Invalid reset payload'), resetSimulation);
router.get('/stats', getSimulatorStats);

export default router;
