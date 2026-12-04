import { formatWholePrice, toneClass } from '../utils/formatters'
import { SIM_MAX_DATE, SIM_MIN_DATE, STARTING_CASH } from '../utils/constants'
import PageContainer from '../components/layout/PageContainer'
import Card from '../components/ui/Card'
import TickerTape from '../components/ui/TickerTape'

const CREATOR_NAME = 'Brady Li'
const SOURCE_URL = 'https://gitfront.io/r/bakedpotats/bia3BNoaSMVC/stockscope-showcase/'
const GITHUB_URL = 'https://github.com/donuting'
const LINKEDIN_URL = 'https://linkedin.com/in/brady-li-b7796a328/'

const CREATOR_LINKS = [
  { label: 'Source', url: SOURCE_URL },
  { label: 'LinkedIn', url: LINKEDIN_URL },
  { label: 'GitHub', url: GITHUB_URL },
]

const MARKET_EVENTS = [
  { date: '1999-01-04', note: 'DOTCOM RUN-UP', positive: true },
  { date: '2001-09-17', note: 'MARKETS REOPEN', positive: false },
  { date: '2008-09-15', note: 'LEHMAN COLLAPSE', positive: false },
  { date: '2010-05-06', note: 'FLASH CRASH', positive: false },
  { date: '2020-03-23', note: 'COVID BOTTOM', positive: true },
  { date: '2021-01-27', note: 'MEME SQUEEZE', positive: true },
]

const FEATURES = [
  {
    tag: 'TIME',
    title: 'Historical time travel',
    body: `Choose any starting date in the dataset. Your balance resets to ${formatWholePrice(STARTING_CASH)} and the simulation begins as if that day were today.`,
  },
  {
    tag: 'STEP',
    title: 'Flexible time jumps',
    body: 'Advance the clock a day, a week, a month, or a year at a time and watch your positions move against real historical closes.',
  },
  {
    tag: 'DATA',
    title: 'Deep-dive analysis',
    body: 'Search any ticker for trailing returns across multiple timeframes, its 52-week range, and a real price chart — all as of your simulated date.',
  },
  {
    tag: 'LIVE',
    title: 'Portfolio tracking',
    body: 'Cash balance, holdings value, and unrealized P&L update every time you step the simulation forward.',
  },
]

const ARCHITECTURE = [
  { layer: 'Frontend', stack: 'React + Tailwind CSS' },
  { layer: 'Backend API', stack: 'Node.js / Express' },
  { layer: 'Database', stack: 'Postgres (Neon) + Prisma ORM' },
  { layer: 'Historical Data', stack: 'Yahoo Finance, via a resumable backfill script' },
]

const DATASET_YEARS = `${SIM_MIN_DATE.slice(0, 4)}–${SIM_MAX_DATE.slice(0, 4)}`

const SYSTEM_STATUS = [
  ['DATASET COVERAGE', `S&P 500 constituents · ${DATASET_YEARS}, daily bars`],
  ['STARTING CAPITAL', formatWholePrice(STARTING_CASH)],
  ['EXECUTION MODEL', "Immediate fill at that day's closing price"],
  ['KNOWN LIMITS', "Today's index members only, so no delisted companies; dividends aren't paid"],
]

function AboutTicker() {
  return (
    <TickerTape
      items={MARKET_EVENTS}
      getKey={(item) => item.date}
      density="compact"
      renderItem={(item) => (
        <>
          <span className="text-ink-subtle">{item.date}</span>
          <span className={toneClass(item.positive)}>
            {item.positive ? '▲' : '▼'}
          </span>
          <span className="font-medium text-ink-muted">{item.note}</span>
        </>
      )}
    />
  )
}

function SectionLabel({ children }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <h2 className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">{children}</h2>
      <span className="h-px flex-1 bg-hairline" aria-hidden="true" />
    </div>
  )
}

function Section({ label, children }) {
  return (
    <section className="mt-12">
      <SectionLabel>{label}</SectionLabel>
      {children}
    </section>
  )
}

export default function About() {
  return (
    <>
      <AboutTicker />
      <PageContainer>
        <div className="pb-4 pt-4">
          <p className="-ml-1 inline-block rounded px-1 text-[13px] font-medium tracking-wide bg-highlight text-on-highlight">About</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.035em] text-ink sm:text-5xl">
            StockScope
          </h1>
          <p className="mt-5 max-w-[65ch] leading-relaxed text-ink-subtle">
            Creating StockScope was a personal goal in exploring full-stack architecture while
            combining it with my passion for stock trading. During the 2020 pandemic, I watched how
            the market dropped to historic lows, and then stocks like Tesla (TSLA) bounced back to
            new highs. That volatility made me realize I could create a platform where anyone can
            replay and experience the same exact situation in the market.
          </p>
          <p className="mt-4 max-w-[65ch] leading-relaxed text-ink-subtle">
            Most stock trading sites give real-time prices and news on a constant basis. But that's
            only half the picture — learning to trade comes from understanding how strategies
            perform across different market conditions, including tech booms and unexpected
            crashes. StockScope is the result of that effort, and I hope it helps others learn and
            enjoy the world of stock trading.
          </p>
        </div>
        <Section label="FEATURES">
          <div className="grid gap-3 sm:grid-cols-2">
            {FEATURES.map((feature) => (
              <Card key={feature.tag} padding="md">
                <span className="inline-block rounded bg-surface-3 px-1.5 py-0.5 font-mono text-[11px] font-medium tracking-wider text-ink-muted">
                  {feature.tag}
                </span>
                <h3 className="mt-3 font-semibold text-ink">{feature.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-subtle">{feature.body}</p>
              </Card>
            ))}
          </div>
        </Section>
        <Section label="ARCHITECTURE">
          <Card padding="none" className="divide-y divide-hairline">
            {ARCHITECTURE.map((row) => (
              <div
                key={row.layer}
                className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:gap-6"
              >
                <div className="w-full shrink-0 text-sm font-medium text-ink sm:w-40">
                  {row.layer}
                </div>
                <div className="text-sm text-ink-subtle">{row.stack}</div>
              </div>
            ))}
          </Card>
        </Section>
        <Section label="SYSTEM STATUS">
          <Card padding="md">
            <div className="mb-4 flex items-center gap-2">
              <span
                className="h-2 w-2 rounded-full bg-accent-text"
                aria-hidden="true"
              />
              <span className="text-xs font-medium tracking-wide text-ink-muted">Simulator facts</span>
            </div>
            <dl className="divide-y divide-hairline text-sm">
              {SYSTEM_STATUS.map(([label, value]) => (
                <div key={label} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:justify-between sm:gap-6">
                  <dt className="shrink-0 text-[11px] font-medium uppercase tracking-wider text-ink-subtle sm:pt-0.5">{label}</dt>
                  <dd className="text-ink-muted sm:text-right">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </Section>
        <div className="pb-16">
          <Section label="CREATOR">
            <Card padding="md">
              <p className="font-mono text-xs text-ink-subtle">$ whoami</p>
              <p className="mt-1 text-lg font-semibold text-ink">{CREATOR_NAME}</p>
              <p className="mt-2 text-sm text-ink-subtle">
                Built as a personal project in full-stack architecture, historical simulation, and
                market data.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {CREATOR_LINKS.map((link) => (
                  <a
                    key={link.label}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center rounded-md border border-hairline-strong bg-surface-2 px-3 text-[13px] text-ink-muted transition-colors hover:border-ink-subtle/60 hover:text-ink"
                  >
                    {link.label} ↗
                  </a>
                ))}
              </div>
            </Card>
          </Section>
        </div>
      </PageContainer>
    </>
  )
}
