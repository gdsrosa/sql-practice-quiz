import type { EventRecord } from './events.ts'
import type { SendResult } from './outbox.ts'

const REQUEST_TIMEOUT_MS = 10_000
const UNIQUE_VIOLATION = '23505'

export interface SupabaseConfig {
  url: string
  publishableKey: string
}

/** Null when the environment variables are not set. */
export function getSupabaseConfig(): SupabaseConfig | null {
  const url = import.meta.env.VITE_SUPABASE_URL
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  return url && publishableKey ? { url: url.replace(/\/+$/, ''), publishableKey } : null
}

export async function sendEvents(config: SupabaseConfig, events: readonly EventRecord[]): Promise<SendResult> {
  try {
    const response = await fetch(`${config.url}/rest/v1/events`, {
      method: 'POST',
      headers: {
        apikey: config.publishableKey,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(events),
      // Lets the request finish if the page is closed.
      keepalive: true,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (response.ok) return 'saved'
    if (response.status === 409) {
      const error = (await response.json()) as { code?: unknown }
      return error.code === UNIQUE_VIOLATION ? 'duplicate' : 'rejected'
    }
    if (response.status === 408 || response.status === 429 || response.status >= 500) return 'retry'
    return 'rejected'
  } catch {
    // Offline, timed out or unreadable: it may or may not have been saved, so send it again unchanged.
    return 'retry'
  }
}
