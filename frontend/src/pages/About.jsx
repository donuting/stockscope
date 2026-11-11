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
          <span className="text-slate-400">{item.date}</span>
          <span className={toneClass(item.positive)}>
            {item.positive ? '▲' : '▼'}
          </span>
          <span className="text-slate-500">{item.note}</span>
        </>
      )}
    />
  )
}

function SectionLabel({ children }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className="font-mono text-sm tracking-widest text-crypto-green">&gt;_ {children}</span>
      <span className="h-px flex-1 bg-bg-card" aria-hidden="true" />
    </div>
  )
}

function Section({ label, children }) {
  return (
    <section className="mt-10">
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
          <p className="font-mono text-xs tracking-[0.3em] text-slate-500">TERMINAL // ABOUT</p>
          <h1 className="mt-3 font-mono text-4xl font-bold tracking-tight text-slate-50 sm:text-5xl">
            StockScope
            <span className="animate-pulse text-crypto-green motion-reduce:animate-none">_</span>
          </h1>
          <p className="mt-4 max-w-2xl text-slate-400">
            Creating StockScope was a personal goal in exploring full-stack architecture while
            combining it with my passion for stock trading. During the 2020 pandemic, I watched how
            the market dropped to historic lows, and then stocks like Tesla (TSLA) bounced back to
            new highs. That volatility made me realize I could create a platform where anyone can
            replay and experience the same exact situation in the market.
          </p>
          <p className="mt-4 max-w-2xl text-slate-400">
            Most stock trading sites give real-time prices and news on a constant basis. But that's
            only half the picture — learning to trade comes from understanding how strategies
            perform across different market conditions, including tech booms and unexpected
            crashes. StockScope is the result of that effort, and I hope it helps others learn and
            enjoy the world of stock trading.
          </p>
        </div>
        <Section label="FEATURES">
          <div className="flex flex-col gap-3">
            {FEATURES.map((feature) => (
              <Card key={feature.tag} radius="md" className="flex gap-4">
                <span className="shrink-0 font-mono text-xs font-semibold tracking-widest text-crypto-green">
                  [{feature.tag}]
                </span>
                <div>
                  <p className="font-semibold text-slate-50">{feature.title}</p>
                  <p className="mt-1 text-sm text-slate-400">{feature.body}</p>
                </div>
              </Card>
            ))}
          </div>
        </Section>
        <Section label="ARCHITECTURE">
          <Card radius="md" padding="none" className="divide-y divide-bg-dark">
            {ARCHITECTURE.map((row) => (
              <div
                key={row.layer}
                className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:gap-6"
              >
                <div className="w-full shrink-0 font-mono text-xs tracking-widest text-crypto-green sm:w-40">
                  {row.layer.toUpperCase()}
                </div>
                <div className="text-sm text-slate-400">{row.stack}</div>
              </div>
            ))}
          </Card>
        </Section>
        <Section label="SYSTEM STATUS">
          <Card radius="md" padding="md">
            <div className="mb-4 flex items-center gap-2">
              <span
                className="h-2 w-2 animate-pulse rounded-full bg-crypto-green motion-reduce:animate-none"
                aria-hidden="true"
              />
              <span className="font-mono text-xs tracking-widest text-crypto-green">ONLINE</span>
            </div>
            <dl className="grid gap-2 font-mono text-xs sm:text-sm">
              {SYSTEM_STATUS.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className="text-slate-200">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </Section>
        <div className="pb-16">
          <Section label="CREATOR">
            <Card radius="md" padding="md">
              <p className="font-mono text-sm text-slate-500">user@stockscope:~$ whoami</p>
              <p className="mt-1 font-mono text-lg font-semibold text-crypto-green">
                {CREATOR_NAME}
              </p>
              <p className="mt-3 text-sm text-slate-400">
                Built as a personal project in full-stack architecture, historical simulation, and
                market data.
              </p>
              <div className="mt-4 flex gap-6">
                {CREATOR_LINKS.map((link) => (
                  <a
                    key={link.label}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-sm text-slate-300 transition-colors hover:text-crypto-green"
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
