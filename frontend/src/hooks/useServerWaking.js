import { useSyncExternalStore } from 'react'
import { isServerWaking, subscribeToServerWaking } from '../services/httpClient'

/** True while a request the user is waiting on has been running for a few seconds. */
export const useServerWaking = () => useSyncExternalStore(subscribeToServerWaking, isServerWaking)
