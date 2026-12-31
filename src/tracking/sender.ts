import { getConsent, subscribeToConsent } from '../consent/consent.ts'
import { countPending, nextBatchDueAt, reserveBatches, settleBatch } from './outbox.ts'
import { getSupabaseConfig, sendEvents } from './supabase.ts'

const SEND_WHEN_WAITING = 10
const SEND_DELAY_MS = 5_000
const MIN_DELAY_MS = 1_000

let timer: ReturnType<typeof setTimeout> | undefined

/** Sends everything that is due. Never throws, because tracking must not affect the quiz. */
export async function flush(): Promise<void> {
  try {
    const config = getSupabaseConfig()
    if (!config || getConsent() !== 'accepted') return
    const batches = reserveBatches(Date.now())
    await Promise.all(
      batches.map(async (batch) => {
        const result = await sendEvents(config, batch.events)
        settleBatch(batch.id, result, Date.now())
        if (import.meta.env.DEV && result === 'rejected') console.warn('[tracking] The server rejected a batch', batch)
      }),
    )
    schedule()
  } catch {
    // The events stay in storage and are tried again with the next event or visit.
  }
}

/** Call after adding an event. */
export function eventAdded(): void {
  if (!getSupabaseConfig()) return
  if (countPending() >= SEND_WHEN_WAITING) void flush()
  else schedule()
}

function schedule(): void {
  clearTimeout(timer)
  const now = Date.now()
  const dueAt = nextBatchDueAt()
  const delays: number[] = []
  if (countPending() > 0) delays.push(SEND_DELAY_MS)
  if (dueAt !== null) delays.push(Math.max(dueAt - now, MIN_DELAY_MS))
  if (delays.length > 0) timer = setTimeout(() => void flush(), Math.min(...delays))
}

/** Sends events left over from earlier visits, and when the page is hidden. Returns a function that stops it. */
export function startSending(): () => void {
  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') void flush()
  }
  const onLeaveOrReconnect = () => void flush()
  const unsubscribe = subscribeToConsent(() => {
    if (getConsent() !== 'accepted') clearTimeout(timer)
  })

  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('pagehide', onLeaveOrReconnect)
  window.addEventListener('online', onLeaveOrReconnect)
  void flush()

  return () => {
    clearTimeout(timer)
    unsubscribe()
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('pagehide', onLeaveOrReconnect)
    window.removeEventListener('online', onLeaveOrReconnect)
  }
}
