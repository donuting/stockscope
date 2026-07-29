/**
 * Shared page wrapper. Replaces the padding/maxWidth/margin inline
 * style object that was copy-pasted into every page component.
 *
 * size="narrow" -> 800px  (About)
 * size="wide"   -> 1200px (Home, Analysis, TopStocks) — default
 */
export default function PageContainer({ children, size = 'wide', className = '' }) {
  const width = size === 'narrow' ? 'max-w-[800px]' : 'max-w-[1200px]'

  return (
    <main className={`mx-auto px-8 py-8 ${width} ${className}`}>
      {children}
    </main>
  )
}
