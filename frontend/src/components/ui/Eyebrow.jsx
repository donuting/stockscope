/** The short label above a page's title. The lime highlight only shows in the light theme. */
export default function Eyebrow({ children }) {
  return (
    <p className="-ml-1 inline-block rounded bg-highlight px-1 text-[13px] font-medium tracking-wide text-on-highlight">
      {children}
    </p>
  )
}
