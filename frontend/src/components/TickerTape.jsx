/**
 * Horizontally auto-scrolling marquee. Used by both Home (a live-looking
 * price ticker) and About (a historical market-events ticker) — same
 * scroll-loop mechanics, different content, so content is fully
 * delegated to the caller via `renderItem`.
 *
 * Renders two back-to-back copies of `items` (each repeated `repeatCount`
 * times) so a CSS `translateX(-50%)` loop is seamless — see the
 * `ticker-scroll` keyframes in global.css. `repeatCount` just needs
 * `items.length * repeatCount` to comfortably exceed the widest
 * realistic viewport; tune per caller if the item list is short.
 */
export default function TickerTape({
  items,
  renderItem,
  getKey,
  repeatCount = 3,
  py = 'py-3',
  gap = 'gap-10',
  itemClassName = 'text-sm',
}) {
  const oneCopy = Array.from({ length: repeatCount }, () => items).flat()
  const loopItems = [...oneCopy, ...oneCopy]

  return (
    <div className={`overflow-hidden border-y border-bg-card ${py}`}>
      <div className={`flex w-max animate-[ticker-scroll_180s_linear_infinite] ${gap} motion-reduce:animate-none`}>
        {loopItems.map((item, index) => (
          <span
            key={`${getKey(item)}-${index}`}
            className={`flex items-center gap-2 whitespace-nowrap font-mono ${itemClassName}`}
          >
            {renderItem(item)}
          </span>
        ))}
      </div>
    </div>
  )
}
