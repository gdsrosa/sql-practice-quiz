import { useSyncExternalStore } from 'react'

export type Route = 'quiz' | 'privacy'

function getRoute(): Route {
  return window.location.hash === '#/privacy' ? 'privacy' : 'quiz'
}

function subscribe(listener: () => void): () => void {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}

export function useHashRoute(): Route {
  return useSyncExternalStore(subscribe, getRoute)
}
