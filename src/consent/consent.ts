import { useSyncExternalStore } from 'react'

export type ConsentChoice = 'accepted' | 'declined'

const CONSENT_KEY = 'sqlquiz.consent'

/** Raise this when the notice changes in a way people must agree to again. Everyone is then asked once more. */
const NOTICE_VERSION = 2

/** Both answers last 12 months. After that the visitor is asked again. */
export const CHOICE_LASTS_MS = 365 * 24 * 60 * 60 * 1000
const CLOCK_TOLERANCE_MS = 24 * 60 * 60 * 1000

interface SavedChoice {
  choice: ConsentChoice
  notice_version: number
  chosen_at: number
}

/** Every id and queued event must use this prefix, so that withdrawing consent deletes all of them. */
export const TRACKING_KEY_PREFIX = 'sqlquiz.tracking.'

const listeners = new Set<() => void>()

/** Holds the choice for this page only when the browser refuses to store it. Takes priority over storage. */
let unsavedChoice: ConsentChoice | null = null

/** Null means there is no valid choice: none was made, it has expired or the notice has changed. Treat it as no consent. */
export function getConsent(): ConsentChoice | null {
  if (unsavedChoice) return unsavedChoice
  try {
    const saved = JSON.parse(localStorage.getItem(CONSENT_KEY) ?? 'null') as Partial<SavedChoice> | null
    if (saved?.notice_version !== NOTICE_VERSION || typeof saved.chosen_at !== 'number') return null
    const age = Date.now() - saved.chosen_at
    // A date in the future means the clock was wrong, so the real age is unknown.
    if (age >= CHOICE_LASTS_MS || age < -CLOCK_TOLERANCE_MS) return null
    return saved.choice === 'accepted' || saved.choice === 'declined' ? saved.choice : null
  } catch {
    return null
  }
}

export function setConsent(choice: ConsentChoice): void {
  // Ids from an expired choice must not carry over into a new one.
  if (choice === 'declined' || getConsent() !== 'accepted') deleteTrackingData()
  try {
    const saved: SavedChoice = { choice, notice_version: NOTICE_VERSION, chosen_at: Date.now() }
    localStorage.setItem(CONSENT_KEY, JSON.stringify(saved))
    unsavedChoice = null
  } catch {
    unsavedChoice = choice
  }
  notify()
}

/** Call when the app starts: without a valid choice, no ids or events may stay in the browser. */
export function clearExpiredConsent(): void {
  if (getConsent() !== null) return
  deleteTrackingData()
  try {
    localStorage.removeItem(CONSENT_KEY)
  } catch {
    // Storage is unavailable, so there is nothing stored to delete.
  }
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
