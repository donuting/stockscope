import { createContext } from 'react'

// Split into its own file (rather than living in AuthContext.jsx or
// hooks/useAuth.js) so that neither of those files mixes a component
// export with a non-component export — that combination breaks React
// Fast Refresh (react-refresh/only-export-components).
export const AuthContext = createContext(null)
