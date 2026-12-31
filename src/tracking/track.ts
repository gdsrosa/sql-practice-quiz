import { getConsent } from '../consent/consent.ts'
import { SCHEMA_VERSION, type EventRecord, type QuizEvent } from './events.ts'
import { ensureVisitorId, touchSession } from './identity.ts'
import { addEvent } from './outbox.ts'
import { getPageContext } from './pageContext.ts'
import { eventAdded } from './sender.ts'
import { getSupabaseConfig } from './supabase.ts'

let lastOccurredAt = 0

/** Two events can fall in the same millisecond. Moving the second on by 1 ms keeps their order in the data. */
function nextTimestamp(): number {
  const now = Date.now()
  const isTie = now <= lastOccurredAt && lastOccurredAt - now < 1000
  lastOccurredAt = isTie ? lastOccurredAt + 1 : now
  return lastOccurredAt
}

/** Records one event. Does nothing without consent, and never throws. */
export function track(event: QuizEvent, attemptId: string | null): void {
  try {
    if (getConsent() !== 'accepted') return
    const occurredAt = nextTimestamp()
    const record: EventRecord = {
      ...event,
      event_id: crypto.randomUUID(),
      schema_version: SCHEMA_VERSION,
      occurred_at: new Date(occurredAt).toISOString(),
      visitor_id: ensureVisitorId(),
      session_id: touchSession(occurredAt),
      attempt_id: attemptId,
      ...getPageContext(),
    }

    if (!getSupabaseConfig()) {
      console.info('[tracking]', record.event_name, record)
      // Kept only in development, for the JSONL download.
      if (!import.meta.env.DEV) return
    }
    addEvent(record)
    eventAdded()
  } catch (error) {
    if (import.meta.env.DEV) console.warn('[tracking] Event not recorded', error)
  }
}
