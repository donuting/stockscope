// The strip renders two identical halves and scrolls -50% (see global.css), so the loop has
// no seam as long as one half is wider than the screen. These two set the apparent speed.
const MIN_ITEMS_PER_HALF = 36
const SCROLL_DURATION_SECONDS = 180

const DENSITY_CLASSES = {
  default: { padding: 'py-2.5', gap: 'gap-10', item: 'text-[13px]' },
  compact: { padding: 'py-2', gap: 'gap-8', item: 'text-xs tracking-wide' },
}

export default function TickerTape({ items, renderItem, getKey, density = 'default' }) {
  if (!items?.length) return null

  const style = DENSITY_CLASSES[density]

  const repeatCount = Math.max(1, Math.ceil(MIN_ITEMS_PER_HALF / items.length))
  const half = Array.from({ length: repeatCount }, () => items).flat()
  const loopItems = [...half, ...half]

  return (
    <div className={`overflow-hidden border-b border-hairline bg-surface-1/60 [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)] ${style.padding}`} aria-hidden="true">
      <div
        className={`flex w-max ${style.gap} motion-reduce:animate-none`}
        style={{ animation: `ticker-scroll ${SCROLL_DURATION_SECONDS}s linear infinite` }}
      >
        {loopItems.map((item, index) => (
          <span
            key={`${getKey(item)}-${index}`}
            className={`flex items-center gap-2 whitespace-nowrap tabular-nums ${style.item}`}
          >
            {renderItem(item)}
          </span>
        ))}
      </div>
    </div>
  )
}
