/**
 * Loads daily price history for every S&P 500 constituent from Yahoo Finance.
 *
 * Run with `npm run backfill`; pass --force to re-fetch everything. Safe to re-run:
 * covered tickers are skipped and each ticker's write is one transaction. It runs
 * sequentially on purpose, since ~500 concurrent calls to an unofficial API get blocked.
 */
import YahooFinance from 'yahoo-finance2';
import { prisma } from '../utils/database.js';
import { DATA_START_DATE, SIMULATOR_END_DATE, SP500_CONSTITUENTS_URL } from '../config/simulator.js';
import { parseCsv } from '../utils/csv.js';
import { addDaysUTC } from '../utils/dates.js';

const REQUEST_DELAY_MS = 300;
const PRICE_FIELDS = ['open', 'high', 'low', 'close'];
const FORCE_REFETCH = process.argv.includes('--force');

const yahooFinance = new YahooFinance();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchConstituents() {
  const response = await fetch(SP500_CONSTITUENTS_URL);
  if (!response.ok) throw new Error(`Failed to fetch S&P 500 list (${response.status})`);

  return parseCsv(await response.text()).map((row) => ({
    // Yahoo uses hyphens where this dataset uses dots, e.g. BRK.B -> BRK-B
    ticker: row.Symbol.trim().replace(/\./g, '-'),
    name: row.Security?.trim() || null,
    sector: row['GICS Sector']?.trim() || null,
  }));
}

/** Compares against DATA_START_DATE, so moving that date earlier re-fetches older backfills. */
async function isAlreadyBackfilled(ticker) {
  if (FORCE_REFETCH) return false;

  const earliest = await prisma.priceHistory.findFirst({
    where: { ticker },
    orderBy: { date: 'asc' },
    select: { date: true },
  });
  return Boolean(earliest && earliest.date <= DATA_START_DATE);
}

async function backfillTicker({ ticker, name, sector }) {
  const { quotes = [] } = await yahooFinance.chart(ticker, {
    period1: DATA_START_DATE,
    // Yahoo excludes period2 itself, so ask for one day past the last bar wanted.
    period2: addDaysUTC(SIMULATOR_END_DATE, 1),
    interval: '1d',
  });

  // Yahoo occasionally returns a bar with a null price, which would fail the whole insert.
  const rows = quotes
    .filter((quote) => PRICE_FIELDS.every((field) => quote[field] != null))
    .map(({ date, open, high, low, close, volume }) => ({
      ticker,
      date,
      open,
      high,
      low,
      close,
      volume: BigInt(Math.round(volume ?? 0)),
    }));

  if (rows.length === 0) throw new Error('No usable price rows returned');

  await prisma.$transaction(async (client) => {
    await client.stock.upsert({ where: { ticker }, update: { name, sector }, create: { ticker, name, sector } });
    // Replacing the ticker's rows keeps a re-run idempotent, even after a partial write.
    await client.priceHistory.deleteMany({ where: { ticker } });
    await client.priceHistory.createMany({ data: rows });
  });

  return rows.length;
}

async function run() {
  console.log('Fetching S&P 500 constituent list...');
  const constituents = await fetchConstituents();
  console.log(`Found ${constituents.length} tickers.`);

  const failed = [];
  let processed = 0;
  let skipped = 0;

  for (const [index, stock] of constituents.entries()) {
    const label = `[${index + 1}/${constituents.length}] ${stock.ticker}`;

    if (await isAlreadyBackfilled(stock.ticker)) {
      skipped += 1;
      console.log(`${label}: already backfilled, skipping`);
      continue;
    }

    try {
      console.log(`${label}: wrote ${await backfillTicker(stock)} daily rows`);
      processed += 1;
    } catch (error) {
      failed.push(stock.ticker);
      console.error(`${label}: FAILED: ${error.message}`);
    }

    await sleep(REQUEST_DELAY_MS);
  }

  console.log(`\nBackfill complete. Processed: ${processed}, skipped: ${skipped}, failed: ${failed.length}`);
  if (failed.length > 0) console.log(`Re-run to retry the failed tickers: ${failed.join(', ')}`);
}

run()
  .catch((error) => {
    console.error('Backfill script crashed:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
