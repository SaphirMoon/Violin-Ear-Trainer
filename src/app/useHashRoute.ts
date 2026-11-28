import { useSyncExternalStore } from 'react'
import { parseHash, type RouteId } from './routes'

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

function getHash(): string {
  return window.location.hash
}

export function useHashRoute(): RouteId {
  return parseHash(useSyncExternalStore(subscribe, getHash))
}
