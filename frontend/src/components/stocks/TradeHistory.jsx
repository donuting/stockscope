import { deltaToneClass, formatDate, formatPrice, toneClass } from '../../utils/formatters'
import { NO_VALUE_PLACEHOLDER } from '../../utils/constants'
import { Table, TableBody, TableEmptyRow, TableHead, Td, Th, Tr } from '../ui/Table'

const RIGHT_ALIGNED_COLUMNS = ['Shares', 'Price', 'Total', 'Realized P&L']
const COLUMN_COUNT = RIGHT_ALIGNED_COLUMNS.length + 3

/** The current run's recent trades, newest first, dated in simulated time. */
export default function TradeHistory({ transactions }) {
  return (
    <section className="mt-12">
      <h3 className="text-xl font-bold text-slate-50">Recent Trades</h3>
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
              <Td mono className="text-slate-400">
                {trade.simDate ? formatDate(trade.simDate) : NO_VALUE_PLACEHOLDER}
              </Td>
              <Td mono className={toneClass(trade.side === 'BUY')}>
                {trade.side}
              </Td>
              <Td mono className="font-semibold text-slate-50">
                {trade.ticker}
              </Td>
              <Td align="right" mono className="text-slate-50">
                {trade.quantity}
              </Td>
              <Td align="right" mono className="text-slate-50">
                {formatPrice(trade.price)}
              </Td>
              <Td align="right" mono className="text-slate-50">
                {formatPrice(trade.total)}
              </Td>
              <Td align="right" mono className={deltaToneClass(trade.realizedPnl)}>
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
