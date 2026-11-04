/**
 * Saves what guests see, the dataset's latest date, so it loads without waking the backend.
 * Historical prices never change, so re-run this only after extending the dataset:
 *   npm run snapshot -- https://your-api.example.com/api
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { MARKET_MOVERS_COUNT } from '../src/utils/constants.js'

const OUTPUT_DIR = new URL('../src/data/', import.meta.url)
const REQUEST_TIMEOUT_MS = 180_000
const CENTS = 100

const apiBaseUrl = process.argv[2]
if (!apiBaseUrl) throw new Error('Usage: npm run snapshot -- <API base URL including /api>')

async function fetchJson(path) {
  const response = await fetch(`${apiBaseUrl}${path}`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
  if (!response.ok) throw new Error(`${path} returned ${response.status}`)
  return response.json()
}

// Display shows two decimals, so anything more only makes the file bigger.
const round = (value) => (value == null ? null : Math.round(value * CENTS) / CENTS)

const toMover = ({ ticker, name, price, pctChange, sparkline }) => ({
  ticker,
  name,
  price: round(price),
  pctChange: round(pctChange),
  sparkline: sparkline.map(round),
})

// Sequential, so the first request wakes the backend and the database for the second.
const stocks = await fetchJson('/stocks')
const { windowStart, windowEnd, gainers, losers } = await fetchJson(`/stocks/market-movers?limit=${MARKET_MOVERS_COUNT}`)

const snapshot = {
  stocks: stocks.map(({ ticker, name, price, delta }) => ({ ticker, name, price: round(price), delta: round(delta) })),
  movers: { windowStart, windowEnd, gainers: gainers.map(toMover), losers: losers.map(toMover) },
}

mkdirSync(OUTPUT_DIR, { recursive: true })
writeFileSync(new URL('guestSnapshot.json', OUTPUT_DIR), `${JSON.stringify(snapshot)}\n`)
console.log(`Saved ${snapshot.stocks.length} stocks through ${windowEnd}.`)
