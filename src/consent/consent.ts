import { useSyncExternalStore } from 'react'

export type ConsentChoice = 'accepted' | 'declined'

const CONSENT_KEY = 'sqlquiz.consent'

/** Every id and queued event must use this prefix, so that withdrawing consent deletes all of them. */
export const TRACKING_KEY_PREFIX = 'sqlquiz.tracking.'

const listeners = new Set<() => void>()

/** Holds the choice for this page only when the browser refuses to store it. Takes priority over storage. */
let unsavedChoice: ConsentChoice | null = null

/** Null means the visitor has not chosen yet, which must be treated as no consent. */
export function getConsent(): ConsentChoice | null {
  if (unsavedChoice) return unsavedChoice
  try {
    const stored = localStorage.getItem(CONSENT_KEY)
    return stored === 'accepted' || stored === 'declined' ? stored : null
  } catch {
    return null
  }
}

export function setConsent(choice: ConsentChoice): void {
  try {
    localStorage.setItem(CONSENT_KEY, choice)
    unsavedChoice = null
  } catch {
    unsavedChoice = choice
  }
  if (choice === 'declined') deleteTrackingData()
  notify()
}

function deleteTrackingData(): void {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(TRACKING_KEY_PREFIX)) localStorage.removeItem(key)
    }
  } catch {
    // Storage is unavailable, so there is nothing stored to delete.
  }
}

function notify(): void {
  for (const listener of [...listeners]) listener()
}

export function subscribeToConsent(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// A choice made in one tab applies to every open tab. The key is null when all storage is cleared.
window.addEventListener('storage', (event) => {
  if (event.key === CONSENT_KEY || event.key === null) notify()
})

export function useConsent(): ConsentChoice | null {
  return useSyncExternalStore(subscribeToConsent, getConsent)
}
