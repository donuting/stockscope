import { useCallback, useEffect, useState } from 'react'
import { useHashRoute } from './hooks/useHashRoute'
import { AuthProvider } from './context/AuthContext'
import { DEFAULT_ROUTE_ID } from './routes'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import WakingBanner from './components/layout/WakingBanner'
import { wakeServer } from './services/stockApi'
import DemoTour from './components/layout/DemoTour'
import ErrorBoundary from './components/layout/ErrorBoundary'
import Home from './pages/Home'
import TopStocks from './pages/TopStocks'
import Analysis from './pages/Analysis'
import About from './pages/About'
import Login from './pages/Login'
import Portfolio from './pages/Portfolio'

const PAGE_COMPONENTS = {
  home: Home,
  top: TopStocks,
  analysis: Analysis,
  about: About,
  login: Login,
  portfolio: Portfolio,
}

function AppShell() {
  const [currentPage, navigate] = useHashRoute()
  const [tourStep, setTourStep] = useState(null)
  const exitTour = useCallback(() => setTourStep(null), [])
  const startTour = useCallback(() => setTourStep(0), [])
  const leavePage = useCallback((page) => {
    exitTour()
    navigate(page)
  }, [exitTour, navigate])

  useEffect(() => {
    wakeServer()
  }, [])

  const CurrentPage = PAGE_COMPONENTS[currentPage] ?? PAGE_COMPONENTS[DEFAULT_ROUTE_ID]

  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar currentPage={currentPage} navigate={leavePage} onStartTour={startTour} />
      <WakingBanner />
      <div className="flex-1">
        {/* Keyed by page, so navigating away clears a crash. */}
        <ErrorBoundary key={currentPage}>
          <CurrentPage navigate={leavePage} onStartTour={startTour} />
        </ErrorBoundary>
      </div>
      <Footer />
      {tourStep !== null && (
        <DemoTour stepIndex={tourStep} onStep={setTourStep} onExit={exitTour} navigate={navigate} />
      )}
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
