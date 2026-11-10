# StockScope

A full-stack stock market simulator built around one idea: replaying actual market history with S&P 500 stocks. Pick a date in history with $100,000 in simulated cash, and trade forward through **real** daily closing prices — no looking ahead or hindsight.

Built with React, Vite, and Tailwind CSS on the frontend, and Node.js/Express with Prisma ORM over Postgres on the backend.

## How it works

### The simulated clock

Every account has its own `simDate`, independent of the real calendar date. Registering (or resetting) picks a starting date, which gets snapped forward to the nearest actual trading day in the dataset if it falls on a weekend or market holiday. From there, every price you see — holdings, watchlist, trending stocks, analysis — is read as of *your* `simDate`, not "today."

You move time forward from the navbar: **+1 Day**, **+1 Week**, **+1 Month**, **+1 Year**, or a custom number of days. Advancing adds that many calendar days to your `simDate`, then snaps forward to the next date that actually exists in the dataset — so jumping "1 day" over a weekend correctly lands you on Monday, not Saturday. If a jump would run past the end of the dataset (Dec 31, 2025), you get an "end of simulation" message instead of a broken date.

### Trading

Buying and selling both execute at that ticker's **closing price on your current `simDate`** — an immediate fill, not a live quote. Each trade is a single atomic database transaction that:
- Checks you have enough cash (buy) or enough shares (sell) before doing anything
- Updates your holding — recalculating a weighted-average cost basis if you already owned some of that ticker
- Adjusts your cash balance
- Records a `Transaction` row, including realized P&L on sells

If there's no price recorded for that ticker on that exact date, the trade is rejected rather than falling back to a stale price.

### Portfolio

Shows cash balance, holdings value (each position marked at its `simDate` closing price), net worth, and per-holding unrealized P&L (market value minus cost basis). "Reset Simulation" lets you restart on a different date entirely — this wipes your holdings and transaction history and puts your cash back to $100,000, since a completely different starting date means a completely different price history to trade against; it's a fresh run, not an edit.

### Trending Stocks & Watchlist

The Trending Stocks page lists the full ~500-ticker roster with price and day-over-day % change as of your `simDate`. Search/filtering happens entirely client-side (the roster is small enough that a backend search endpoint isn't worth the round trip). Starring a stock moves it into your Watchlist, which sits above the main list and is priced the same way — logged out, you can browse and search, but buying and watching both prompt a login.

### Market Movers

On the homepage, shows the biggest gainers/losers over the most recent 30 trading days in the dataset. Guests see it centered on the dataset's latest date; logged-in users see it centered on their own `simDate`, so what counts as "recent" shifts as you move through the simulation.

### Deep-Dive Analysis

Search any ticker to see trailing returns across five timeframes (1W, 1M, 6M, YTD, 1Y), a 52-week high/low range bar, day high/low, volume, and a real price chart — all computed as of your `simDate` (or the latest available date if you're not logged in).

### Simulation Statistics

The two numbers on the homepage — total trades executed and total days simulated — are **aggregate, community-wide counters** summed across every account on the platform, not your personal stats. They're visible to everyone, logged in or not, as a running measure of overall activity; they're a separate concept from Market Movers, which *does* change based on login.

### Accounts

Registration and login use bcrypt-hashed passwords and a JWT session token (7-day expiry), sent as a Bearer token on authenticated requests. On mount, the frontend re-fetches the current user from the backend rather than trusting a possibly-stale cached session — so if you advance the simulation in one tab, a second tab picks up the correct date instead of silently drifting out of sync.

## Architecture

| Layer | Stack |
|---|---|
| Frontend | React + Vite + Tailwind CSS |
| Backend API | Node.js / Express |
| Database | Postgres (Neon) + Prisma ORM |
| Historical data | Yahoo Finance, ingested via a resumable backfill script |

The frontend and backend are separate deployable projects communicating over a REST API — there's no server-side rendering or shared build step between them.

## Dataset

- **Coverage:** S&P 500 constituents, daily bars, 2015–2025
- **Starting capital:** $100,000 per simulation
- **Execution model:** immediate fill at that day's closing price — no partial fills, no intraday movement, no slippage modeling

## Getting started

**Backend**
```bash
cd backend
npm install
cp .env.example .env   # then fill in DATABASE_URL and JWT_SECRET (32+ random characters)
npx prisma generate
npm start
```

**Frontend**
```bash
cd frontend
npm install
# .env: VITE_API_BASE_URL=http://localhost:8080/api (or your deployed backend URL, including the /api suffix)
npm run dev
```

**Checks**
```bash
(cd backend && npm test)                     # API tests (no database needed — Prisma is mocked)
(cd frontend && npm test && npm run lint)    # component/unit tests; ESLint incl. jsx-a11y
```

**Schema changes**

The schema is applied with `npx prisma db push`. It uses the `citext` extension so usernames and emails are case-insensitive; `db push` enables it.

**Moving from Azure SQL**

With `DATABASE_URL` pointing at the new, empty Postgres database:
```bash
cd backend
npx prisma db push
AZURE_DATABASE_URL="sqlserver://..." npm run copy-from-azure
```
It copies every table with its ids, so existing logins keep working, checks each row count against Azure, and refuses to run if the target already has users.

## Deployment

Currently deployed with the frontend on Netlify, the API on Render, and the database on Neon. `VITE_API_BASE_URL` is baked into the frontend at build time, so changing it requires a fresh Netlify deploy, not just an updated environment variable.

On the API host, set (see `backend/.env.example`):

- `CORS_ORIGINS` to the frontend's origin. It defaults to localhost only, so without it browsers refuse every response from the deployed API.
- `TRUST_PROXY` to the number of proxies in front of the app. Without it, every request appears to come from the host's proxy, so all visitors share a single rate-limit bucket.
- `NODE_ENV=production`, and a `JWT_SECRET` of at least 32 characters.

### Cold starts

Render and the database both sleep when idle, and a cold request can take about two minutes to wake them. Guests never wait for prices: Home and Trending Stocks read a saved snapshot of the dataset's latest date from `frontend/src/data/guestSnapshot.json`. After extending the dataset, refresh it with `npm run snapshot -- <API base URL>` in `frontend/`. Other requests retry while the backend wakes and show a notice if they take more than a few seconds.

Enjoy your own simulated journey!
