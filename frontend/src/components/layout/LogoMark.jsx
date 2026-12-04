/** The StockScope mark: a rising line inside a rounded square. public/favicon.svg matches it. */
export default function LogoMark({ className = 'h-6 w-6' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="var(--color-accent)" />
      <path
        d="M5.5 16.5 10 12l3 3 5.5-6.5"
        fill="none"
        stroke="var(--color-logo-line)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18.5" cy="8.5" r="1.5" fill="var(--color-logo-line)" />
    </svg>
  )
}
