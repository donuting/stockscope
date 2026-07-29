export default function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-700 px-8 py-8 text-center text-slate-400">
      <p>&copy; {new Date().getFullYear()} StockScope. All financial data is mock data from past years.</p>
    </footer>
  )
}
