import { TRACKING_KEY_PREFIX } from '../consent/consent.ts'

const VISITOR_KEY = `${TRACKING_KEY_PREFIX}visitor_id`
const SESSION_KEY = `${TRACKING_KEY_PREFIX}session`

export const SESSION_TIMEOUT_MS = 30 * 60 * 1000

interface Session {
  id: string
  last_event_at: number
}

/** Reads the visitor id without creating one. */
export function getVisitorId(): string | null {
  try {
    return localStorage.getItem(VISITOR_KEY)
  } catch {
    return null
  }
}

/** Call only with consent. Throws if the browser refuses to store the id. */
export function ensureVisitorId(): string {
  const existing = getVisitorId()
  if (existing) return existing
  const id = crypto.randomUUID()
  localStorage.setItem(VISITOR_KEY, id)
  return id
}

/** Call only with consent, once per event: each event keeps the session alive. */
export function touchSession(now: number): string {
  const session = readSession()
  const id = session && now - session.last_event_at < SESSION_TIMEOUT_MS ? session.id : crypto.randomUUID()
  localStorage.setItem(SESSION_KEY, JSON.stringify({ id, last_event_at: now } satisfies Session))
  return id
}

function readSession(): Session | null {
  try {
    const value = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null') as Partial<Session> | null
    if (typeof value?.id !== 'string' || typeof value.last_event_at !== 'number') return null
    return { id: value.id, last_event_at: value.last_event_at }
  } catch {
    return null
  }
}
