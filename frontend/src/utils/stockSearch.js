/** Case-insensitive match against a stock's ticker or company name. A blank query matches everything. */
export function matchesStockQuery(stock, rawQuery) {
  const query = rawQuery.trim().toLowerCase()
  return stock.ticker.toLowerCase().includes(query) || (stock.name ?? '').toLowerCase().includes(query)
}
