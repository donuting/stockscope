const ALIGN_CLASSES = {
  left: 'text-left',
  right: 'text-right',
}

export function Table({ className = '', children }) {
  return (
    <div className={`overflow-x-auto rounded-xl border border-hairline bg-surface-1 ${className}`}>
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  )
}

export function TableHead({ children }) {
  return (
    <thead>
      <tr className="border-b border-hairline text-left">{children}</tr>
    </thead>
  )
}

export function Th({ align = 'left', children }) {
  return (
    <th
      className={`whitespace-nowrap px-4 py-2.5 text-[11px] font-medium uppercase tracking-wider text-ink-subtle ${ALIGN_CLASSES[align]}`}
    >
      {children}
    </th>
  )
}

export function TableBody({ children }) {
  return <tbody>{children}</tbody>
}

export function Tr({ hoverable = false, children }) {
  const hover = hoverable ? 'transition-colors hover:bg-surface-2' : ''
  return <tr className={`border-b border-hairline last:border-b-0 ${hover}`}>{children}</tr>
}

/** `numeric` lines digits up in columns; right-aligned cells get it by default. */
export function Td({ align = 'left', numeric = align === 'right', className = '', children }) {
  return (
    <td
      className={`px-4 py-3 ${ALIGN_CLASSES[align]} ${numeric ? 'tabular-nums' : ''} ${className}`}
    >
      {children}
    </td>
  )
}

export function TableEmptyRow({ colSpan, children }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-8 text-center text-ink-subtle">
        {children}
      </td>
    </tr>
  )
}
