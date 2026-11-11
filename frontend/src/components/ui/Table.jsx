const ALIGN_CLASSES = {
  left: 'text-left',
  right: 'text-right',
}

export function Table({ className = '', children }) {
  return (
    <div className={`overflow-x-auto ${className}`}>
      <table className="w-full border-collapse">{children}</table>
    </div>
  )
}

export function TableHead({ children }) {
  return (
    <thead>
      <tr className="text-left text-slate-400">{children}</tr>
    </thead>
  )
}

export function Th({ align = 'left', children }) {
  return <th className={`px-4 py-3.5 ${ALIGN_CLASSES[align]}`}>{children}</th>
}

export function TableBody({ children }) {
  return <tbody className="border-t border-bg-card">{children}</tbody>
}

export function Tr({ hoverable = false, children }) {
  const hover = hoverable ? 'transition-colors hover:bg-slate-800/50' : ''
  return <tr className={`border-b border-bg-card ${hover}`}>{children}</tr>
}

export function Td({ align = 'left', mono = false, className = '', children }) {
  return (
    <td
      className={`px-4 py-4 ${ALIGN_CLASSES[align]} ${mono ? 'font-mono' : ''} ${className}`}
    >
      {children}
    </td>
  )
}

export function TableEmptyRow({ colSpan, children }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-4 text-slate-400">
        {children}
      </td>
    </tr>
  )
}
