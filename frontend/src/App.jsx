import { useHashRoute } from './hooks/useHashRoute'
import { AuthProvider } from './context/AuthContext'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import Home from './pages/Home'
import TopStocks from './pages/TopStocks'
import Analysis from './pages/Analysis'
import About from './pages/About'
import Login from './pages/Login'
import Portfolio from './pages/Portfolio'

const PAGES = {
  home: Home,
  top: TopStocks,
  analysis: Analysis,
  about: About,
  login: Login,
  portfolio: Portfolio,
}

function AppShell() {
  const [currentPage, navigate] = useHashRoute()
  const CurrentPage = PAGES[currentPage] ?? Home

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar setCurrentPage={navigate} currentPage={currentPage} />

      <div className="flex-1">
        <CurrentPage navigate={navigate} />
      </div>

      <Footer />
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  )
}
