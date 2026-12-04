import { deltaToneClass, formatDate, formatPrice } from '../../utils/formatters'
import { NO_VALUE_PLACEHOLDER } from '../../utils/constants'
import { Table, TableBody, TableEmptyRow, TableHead, Td, Th, Tr } from '../ui/Table'

const RIGHT_ALIGNED_COLUMNS = ['Shares', 'Price', 'Total', 'Realized P&L']
const COLUMN_COUNT = RIGHT_ALIGNED_COLUMNS.length + 3

/** The current run's recent trades, newest first, dated in simulated time. */
export default function TradeHistory({ transactions }) {
  return (
    <section className="mt-12">
      <h3 className="text-base font-semibold text-ink">Recent Trades</h3>
      <Table className="mt-4">
        <TableHead>
          <Th>Date</Th>
          <Th>Side</Th>
          <Th>Ticker</Th>
          {RIGHT_ALIGNED_COLUMNS.map((column) => (
            <Th key={column} align="right">
              {column}
            </Th>
          ))}
        </TableHead>
        <TableBody>
          {transactions.map((trade) => (
            <Tr key={trade.id}>
              <Td numeric className="whitespace-nowrap text-ink-subtle">
                {trade.simDate ? formatDate(trade.simDate) : NO_VALUE_PLACEHOLDER}
              </Td>
              <Td>
                <span
                  className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold tracking-wider ${
                    trade.side === 'BUY' ? 'bg-accent/15 text-accent-text' : 'bg-surface-3 text-ink-muted'
                  }`}
                >
                  {trade.side}
                </span>
              </Td>
              <Td className="font-semibold text-ink">
                {trade.ticker}
              </Td>
              <Td align="right" className="text-ink">
                {trade.quantity}
              </Td>
              <Td align="right" className="text-ink">
                {formatPrice(trade.price)}
              </Td>
              <Td align="right" className="text-ink">
                {formatPrice(trade.total)}
              </Td>
              <Td align="right" className={deltaToneClass(trade.realizedPnl)}>
                {formatPrice(trade.realizedPnl)}
              </Td>
            </Tr>
          ))}
          {transactions.length === 0 && <TableEmptyRow colSpan={COLUMN_COUNT}>No trades yet in this run.</TableEmptyRow>}
        </TableBody>
      </Table>
    </section>
  )
}
