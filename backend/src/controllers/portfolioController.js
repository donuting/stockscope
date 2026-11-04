import { buildPortfolio } from '../services/portfolioService.js';

export const getPortfolio = async (req, res) => {
  res.json(await buildPortfolio(req.userId));
};
