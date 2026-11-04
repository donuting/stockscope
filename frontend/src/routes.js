export const ROUTES = [
  { id: 'home', label: 'Home' },
  { id: 'top', label: 'Top Stocks' },
  { id: 'analysis', label: 'Analysis' },
  { id: 'about', label: 'About' },
  { id: 'login', label: 'Log In', hiddenFromNav: true },
  { id: 'portfolio', label: 'Portfolio', requiresAuth: true },
]

export const DEFAULT_ROUTE_ID = 'home'

const ROUTE_IDS = new Set(ROUTES.map((route) => route.id))

export const isValidRouteId = (id) => ROUTE_IDS.has(id)

// `login` is excluded because the navbar renders its own Log In / Log Out button.
export const getNavRoutes = (isAuthenticated) =>
  ROUTES.filter((route) => !route.hiddenFromNav && (!route.requiresAuth || isAuthenticated))
