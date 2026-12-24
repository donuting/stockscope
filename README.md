# StockScope

A full-stack stock market simulator built around one idea: replaying actual market history with S&P 500 stocks. Pick a date in history with $100,000 in simulated cash, and trade forward through **real** daily closing prices — no looking ahead or hindsight.

Built with React, Vite, and Tailwind CSS on the frontend, and Node.js/Express with Prisma ORM over Postgres on the backend.

**Live site:** [stockscopesim.netlify.app](https://stockscopesim.netlify.app). Browsing works straight away; the first login or trade after a quiet spell can take a minute or two while the API wakes up (see [Cold starts](#cold-starts)).

## How it works

### The simulated clock

Every account has its own `simDate`, independent of the real calendar date. Registering (or resetting) picks a starting date, which gets snapped forward to the nearest actual trading day in the dataset if it falls on a weekend or market holiday. From there, every price you see — holdings, watchlist, trending stocks, analysis — is read as of *your* `simDate`, not "today." The API takes that date from your login, never from the request, so a logged-in session can't be served prices from its own future.

You move time forward from the navbar: **+1 Day**, **+1 Week**, **+1 Month**, **+1 Year**, or a custom number of days. Advancing adds that many calendar days to your `simDate`, then snaps forward to the next date that actually exists in the dataset — so jumping "1 day" over a weekend correctly lands you on Monday, not Saturday. If a jump would run past the end of the dataset (Dec 30, 2025), you get an "end of simulation" message instead of a broken date.

### Trading

Buying and selling both execute at that ticker's **closing price on your current `simDate`** — an immediate fill, not a live quote. Each trade is a single atomic database transaction that:
- Checks you have enough cash (buy) or enough shares (sell) before doing anything
- Updates your holding — recalculating a weighted-average cost basis if you already owned some of that ticker
- Adjusts your cash balance, in whole cents
- Records a `Transaction` row with the simulated date, including realized P&L on sells

Each trade locks the account first, so two orders sent at once fill one after the other and can't spend the same cash or sell the same shares twice. An order also carries the date its page was showing: if you've since moved the clock in another tab, it's refused instead of filling at a price you never saw. If there's no price recorded for that ticker on that exact date, the trade is rejected rather than falling back to a stale price.

### Portfolio

Shows cash balance, holdings value (each position marked at its `simDate` closing price), net worth, and per-holding unrealized P&L (market value minus cost basis), followed by your recent trades with their simulated dates and realized P&L. "Reset Simulation" lets you restart on a different date entirely — this wipes your holdings and transaction history and puts your cash back to $100,000, since a completely different starting date means a completely different price history to trade against; it's a fresh run, not an edit.

### Trending Stocks & Watchlist

The Trending Stocks page lists the full ~500-ticker roster with price and day-over-day % change as of your `simDate`. Search/filtering happens entirely client-side (the roster is small enough that a backend search endpoint isn't worth the round trip). Starring a stock moves it into your Watchlist, which sits above the main list and is priced the same way — logged out, you can browse and search, but buying and watching both prompt a login.

### Market Movers

On the homepage, shows the biggest gainers/losers over the most recent 30 trading days in the dataset. Guests see it centered on the dataset's latest date; logged-in users see it centered on their own `simDate`, so what counts as "recent" shifts as you move through the simulation.

### Deep-Dive Analysis

Search any ticker to see trailing returns across five timeframes (1W, 1M, 6M, YTD, 1Y), a 52-week high/low range bar, day high/low, volume, and a real price chart — all computed as of your `simDate` (or the latest available date if you're not logged in).

### Simulation Statistics

The two numbers on the homepage — total trades executed and total days simulated — are **aggregate, community-wide counters** summed across every account on the platform, not your personal stats. They're visible to everyone, logged in or not, as a running measure of overall activity. Each account keeps lifetime counters that a reset doesn't clear, so the totals only ever go up; they're a separate concept from Market Movers, which *does* change based on login.

### Accounts

Registration and login use bcrypt-hashed passwords and a JWT session token (7-day expiry), sent as a Bearer token on authenticated requests. The frontend re-fetches the current user on load rather than trusting a cached session, follows changes made in other tabs as they happen, and logs out as soon as the API refuses its token.

Sign-ups are limited to one per IP per day plus a site-wide daily cap, and failed logins are limited both per IP and per account. Those counters, apart from the site-wide cap, live in the API's memory and reset when it restarts.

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
- **Known limits:** the roster is today's index members, so companies that were delisted or dropped from the index are missing (survivorship bias); prices are split-adjusted and dividends aren't paid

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
GitHub Actions runs the same checks, plus the production build, on every pull request (`.github/workflows/ci.yml`). The frontend tests also compare its copies of the simulator's rules with the backend's, so the two can't drift apart unnoticed.

The trade-locking tests need a real Postgres, so they run separately and not in CI. Point them at a disposable database such as a Neon branch; they refuse to run against the one in `DATABASE_URL`:
```bash
cd backend
TEST_DATABASE_URL="<pooled branch connection string>" npm run test:integration
```

**Schema changes**

The schema is versioned with Prisma Migrate, and the migrations in `backend/prisma/migrations/` are the record of every change. To change it, edit `schema.prisma`, run `npx prisma migrate dev --name <what-changed>` against a development database (a Neon branch works well), and commit the new folder. Apply pending migrations to a deployed database with `npx prisma migrate deploy`, together with the deploy of the code that needs them: the old code can't write to the new schema, nor the new code to the old one. On Neon, run migration commands with the direct connection string (the host without `-pooler`), since Prisma Migrate takes a lock that the pooler doesn't support; the running app keeps using the pooled one.

A database that was created with `prisma db push` before migrations existed already has the first migration's tables. Mark that one as applied once, then deploy the rest:
```bash
cd backend
npx prisma migrate resolve --applied 0_init
npx prisma migrate deploy
```

**Moving from Azure SQL**

With `DATABASE_URL` pointing at the new, empty Postgres database:
```bash
cd backend
npx prisma migrate deploy
AZURE_DATABASE_URL="sqlserver://..." npm run copy-from-azure
```
It copies every table with its ids, so existing logins keep working, checks each row count against Azure, and refuses to run if the target already has users. It can't resume: if it fails part-way, empty the target's tables before running it again.

## Deployment

Currently deployed with the frontend on Netlify, the API on Render, and the database on Neon. `VITE_API_BASE_URL` is baked into the frontend at build time, so changing it requires a fresh Netlify deploy, not just an updated environment variable. The same origin is named in `netlify.toml`'s Content-Security-Policy (`connect-src`), which must be changed with it or browsers block every API call.

On the API host, set (see `backend/.env.example`):

- `CORS_ORIGINS` to the frontend's origin. It defaults to localhost only, so without it browsers refuse every response from the deployed API.
- `TRUST_PROXY` to the number of proxies in front of the app. Without it, every request appears to come from the host's proxy, so all visitors share a single rate-limit bucket.
- `NODE_ENV=production`, and a `JWT_SECRET` of at least 32 characters.

### Cold starts

Render and the database both sleep when idle, and a cold request can take about two minutes to wake them. Guests never wait for prices: Home and Trending Stocks read a saved snapshot of the dataset's latest date from `frontend/src/data/guestSnapshot.json`. After extending the dataset, refresh it with `npm run snapshot -- <API base URL>` in `frontend/`. Reads retry while the backend wakes and show a notice if they take more than a few seconds. Writes, such as a trade, are never retried automatically, since a request that failed may still have been applied.

Enjoy your own simulated journey!
