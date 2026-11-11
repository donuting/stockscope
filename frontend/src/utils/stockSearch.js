/** Lower is a better match, -1 is none: exact ticker, ticker prefix, name prefix, then anywhere. */
function matchRank(stock, query) {
  const ticker = stock.ticker.toLowerCase()
  const name = (stock.name ?? '').toLowerCase()
  return [ticker === query, ticker.startsWith(query), name.startsWith(query), ticker.includes(query) || name.includes(query)].indexOf(true)
}

/** Case-insensitive search on ticker or company name, best match first. A blank query returns the list as it was. */
export function searchStocks(stocks, rawQuery) {
  const query = rawQuery.trim().toLowerCase()
  if (!query) return stocks

  return stocks
    .map((stock) => ({ stock, rank: matchRank(stock, query) }))
    .filter(({ rank }) => rank !== -1)
    .sort((a, b) => a.rank - b.rank)
    .map(({ stock }) => stock)
}
