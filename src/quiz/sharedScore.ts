import { useEffect, useState } from 'react'
import { QUESTIONS } from './questions.ts'

const PREFIX = '#/shared/'

/**
 * The link a visitor shares. The score sits after the #, so it is never sent to the web host.
 * Campaign and test flags from the current address are not passed on.
 */
export function buildShareUrl(score: number): string {
  return `${window.location.origin}${window.location.pathname}?utm_source=share${PREFIX}${score}`
}

/** Anyone can edit the link, so anything but a possible score is ignored. */
export function parseSharedScore(hash: string): number | null {
  const value = hash.startsWith(PREFIX) ? hash.slice(PREFIX.length) : ''
  if (!/^\d{1,2}$/.test(value)) return null
  const score = Number(value)
  return score <= QUESTIONS.length ? score : null
}

/** The friend's score from the link. Kept after moving to another page, which changes the address. */
export function useSharedScore(): number | null {
  const [score, setScore] = useState(() => parseSharedScore(window.location.hash))

  useEffect(() => {
    const onHashChange = () => {
      const shared = parseSharedScore(window.location.hash)
      if (shared !== null) setScore(shared)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  return score
}
