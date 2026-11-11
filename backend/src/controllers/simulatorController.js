/** The simulated clock and the public activity stats. */
import * as simulator from '../services/simulatorService.js';
import { toPublicUser } from '../utils/serializers.js';
import { parseDateOnly } from '../utils/dates.js';
import { toWholeNumber } from '../utils/stocks.js';

const DEFAULT_JUMP_DAYS = 1;
const END_OF_SIMULATION = 'You have reached the end of the simulation.';

export const advanceSimDate = async (req, res) => {
  const result = await simulator.advanceSimDate(req.userId, toWholeNumber(req.body?.days) ?? DEFAULT_JUMP_DAYS);
  res.json(result.atEnd ? { ...result, message: END_OF_SIMULATION } : result);
};

export const resetSimulation = async (req, res) => {
  const user = await simulator.resetSimulation(req.userId, parseDateOnly(req.body.startDate));
  res.json({ user: toPublicUser(user) });
};

export const getSimulatorStats = async (req, res) => {
  res.json(await simulator.getSimulatorStats());
};
