import LogoMark from './LogoMark'

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-hairline">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-4 py-8 text-xs text-ink-subtle sm:flex-row sm:items-start sm:justify-between sm:px-8">
        <p className="flex items-center gap-2">
          <LogoMark className="h-4 w-4" />
          &copy; {new Date().getFullYear()} StockScope. Prices are real historical market data; all
          trading is simulated.
        </p>
        <p className="max-w-sm sm:text-right">
          Hosted on free-tier services, so the first request after a quiet spell can be slow.
        </p>
      </div>
    </footer>
  )
}
