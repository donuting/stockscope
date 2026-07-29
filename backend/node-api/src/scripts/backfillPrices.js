import 'dotenv/config';
const { prisma } = require('../utils/database.js');
import YahooFinance from 'yahoo-finance2';
import { DATA_START_DATE, SIMULATOR_END_DATE, SP500_CONSTITUENTS_URL } from '../data/simulatorConfig.js';

const yahooFinance = new YahooFinance();

const REQUEST_DELAY_MS = 300; // be polite to Yahoo's servers across ~500 sequential requests
const FORCE_REFETCH = process.argv.includes('--force');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Full-text CSV parser — walks the whole file as one character stream so
// quoted fields containing embedded commas *or* newlines (both legal in
// CSV) parse correctly. A naive split('\n')-then-parse-each-line approach
// breaks silently whenever a field has a literal newline inside quotes:
// it splits one logical row into two, shifting every column in the row
// that follows. That's what produced "FDXF"/"HONA" instead of "FDX"/"HON".
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"'; // escaped quote inside a quoted field
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && next === '\n') {
        i += 1; // treat \r\n as one line ending
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const [headers, ...dataRows] = rows.filter((values) => values.length > 1 || values[0] !== '');
  return dataRows.map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index]])));
}

async function fetchConstituents() {
  const response = await fetch(SP500_CONSTITUENTS_URL);

  if (!response.ok) {
    throw new Error(`Failed to fetch S&P 500 list (${response.status})`);
  }

  const rows = parseCsv(await response.text());

  return rows.map((row) => ({
    // Yahoo uses hyphens where this dataset uses dots, e.g. BRK.B -> BRK-B
    ticker: row.Symbol.trim().replace(/\./g, '-'),
    name: row.Security?.trim() || null,
    sector: row['GICS Sector']?.trim() || null,
  }));
}

async function isAlreadyBackfilled(ticker) {
  if (FORCE_REFETCH) {
    return false;
  }

  const earliest = await prisma.priceHistory.findFirst({
    where: { ticker },
    orderBy: { date: 'asc' },
    select: { date: true },
  });

  // Already covers the desired range only if its earliest row reaches
  // back to (or past) DATA_START_DATE. If DATA_START_DATE gets pushed
  // earlier later on, tickers backfilled under the old range correctly
  // get re-fetched instead of being silently skipped.
  return Boolean(earliest && earliest.date <= DATA_START_DATE);
}

async function backfillTicker({ ticker, name, sector }) {
  const result = await yahooFinance.chart(ticker, {
    period1: DATA_START_DATE,
    period2: SIMULATOR_END_DATE,
    interval: '1d',
  });

  const rows = (result.quotes || [])
    .filter((quote) => quote.close != null && quote.open != null)
    .map((quote) => ({
      ticker,
      date: quote.date,
      open: quote.open,
      high: quote.high,
      low: quote.low,
      close: quote.close,
      volume: BigInt(Math.round(quote.volume ?? 0)),
    }));

  if (rows.length === 0) {
    throw new Error('No usable price rows returned');
  }

  const latest = rows[rows.length - 1];
  const previous = rows.length > 1 ? rows[rows.length - 2] : latest;
  const delta = previous.close ? ((latest.close - previous.close) / previous.close) * 100 : 0;

  await prisma.$transaction(async (client) => {
    await client.stock.upsert({
      where: { ticker },
      update: {
        name,
        sector,
        price: latest.close,
        high: latest.high,
        low: latest.low,
        volume: latest.volume,
        delta,
      },
      create: {
        ticker,
        name,
        sector,
        price: latest.close,
        high: latest.high,
        low: latest.low,
        volume: latest.volume,
        delta,
      },
    });

    // No skipDuplicates here on purpose — it's not supported on SQL
    // Server in Prisma. Delete-then-recreate per ticker inside this
    // transaction is idempotent and safe to re-run instead.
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

  for (let i = 0; i < constituents.length; i += 1) {
    const stock = constituents[i];
    const progress = `[${i + 1}/${constituents.length}]`;

    if (await isAlreadyBackfilled(stock.ticker)) {
      skipped += 1;
      console.log(`${progress} ${stock.ticker} — already backfilled, skipping`);
      continue;
    }

    try {
      const rowCount = await backfillTicker(stock);
      processed += 1;
      console.log(`${progress} ${stock.ticker} — wrote ${rowCount} daily rows`);
    } catch (error) {
      failed.push(stock.ticker);
      console.error(`${progress} ${stock.ticker} — FAILED: ${error.message}`);
    }

    await sleep(REQUEST_DELAY_MS);
  }

  console.log('\n--- Backfill complete ---');
  console.log(`Processed: ${processed}`);
  console.log(`Skipped (already had data): ${skipped}`);
  console.log(`Failed: ${failed.length}`);

  if (failed.length > 0) {
    console.log('Failed tickers:', failed.join(', '));
    console.log('Re-run the script to retry just these — already-succeeded tickers will be skipped.');
  }

  await prisma.$disconnect();
}

run().catch(async (error) => {
  console.error('Backfill script crashed:', error);
  await prisma.$disconnect();
  process.exit(1);
});