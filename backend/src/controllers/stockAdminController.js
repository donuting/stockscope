/** POST /api/stocks: admin upsert of a roster row. Prices are only ever loaded by the backfill. */
import { prisma } from '../utils/database.js';
import { normalizeTicker } from '../utils/stocks.js';

const optionalText = (value) => value?.trim() || null;

export const createOrUpdateStock = async (req, res) => {
  const ticker = normalizeTicker(req.body.ticker);
  const details = { name: optionalText(req.body.name), sector: optionalText(req.body.sector) };

  const stock = await prisma.stock.upsert({
    where: { ticker },
    update: details,
    create: { ticker, ...details },
    select: { ticker: true, name: true, sector: true, updatedAt: true },
  });

  res.json(stock);
};
