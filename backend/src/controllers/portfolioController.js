import { buildPortfolio, listTransactions } from '../services/portfolioService.js';

export const getPortfolio = async (req, res) => {
  res.json(await buildPortfolio(req.userId));
};

export const getTransactions = async (req, res) => {
  res.json(await listTransactions(req.userId));
};
