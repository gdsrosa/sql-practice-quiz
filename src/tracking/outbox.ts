import { TRACKING_KEY_PREFIX } from '../consent/consent.ts'
import type { EventRecord } from './events.ts'

const OUTBOX_KEY = `${TRACKING_KEY_PREFIX}outbox`

export const BATCH_SIZE = 20
/** Keeps one round of requests under the 64 KB browsers allow for keepalive. */
const MAX_BATCHES_PER_ROUND = 3
const MAX_STORED_EVENTS = 1000
/** Longer than the request timeout, so a batch is never due while it is still being sent. */
const RESERVATION_MS = 15_000
const FIRST_RETRY_MS = 5_000
const MAX_RETRY_MS = 5 * 60_000
const MAX_REJECTIONS = 5

/** Never changes after it is created. The server saves all of a batch or none of it. */
export interface Batch {
  id: string
  events: EventRecord[]
  attempts: number
  rejections: number
  /** Null once the server has rejected the batch too often to keep trying. */
  next_attempt_at: number | null
}

interface Outbox {
  pending: EventRecord[]
  batches: Batch[]
}

export type SendResult = 'saved' | 'duplicate' | 'retry' | 'rejected'

function read(): Outbox {
  try {
    const value = JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? 'null') as Partial<Outbox> | null
    if (Array.isArray(value?.pending) && Array.isArray(value.batches)) {
      return { pending: value.pending, batches: value.batches }
    }
  } catch {
    // Unreadable data cannot be sent, so start again.
  }
  return { pending: [], batches: [] }
}

function write(outbox: Outbox): void {
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox))
}

export function addEvent(event: EventRecord): void {
  const outbox = read()
  outbox.pending.push(event)
  dropOldest(outbox)
  write(outbox)
}

/** Stops a long outage from filling storage. Batches the server refused go first, then the oldest. */
function dropOldest(outbox: Outbox): void {
  let total = outbox.pending.length + outbox.batches.reduce((sum, batch) => sum + batch.events.length, 0)
  while (total > MAX_STORED_EVENTS) {
    const refused = outbox.batches.findIndex((batch) => batch.next_attempt_at === null)
    const [dropped] = outbox.batches.splice(Math.max(refused, 0), 1)
    if (dropped) {
      total -= dropped.events.length
    } else {
      outbox.pending.shift()
      total -= 1
    }
  }
}

/**
 * Groups waiting events into batches and returns those due to be sent. They are
 * reserved in storage first, so other tabs skip them, and if this page closes
 * before the reply they are sent again later.
 */
export function reserveBatches(now: number): Batch[] {
  const outbox = read()
  while (outbox.pending.length > 0) {
    outbox.batches.push({
      id: crypto.randomUUID(),
      events: outbox.pending.splice(0, BATCH_SIZE),
      attempts: 0,
      rejections: 0,
      next_attempt_at: now,
    })
  }
  const due = outbox.batches
    .filter((batch) => batch.next_attempt_at !== null && batch.next_attempt_at <= now)
    .slice(0, MAX_BATCHES_PER_ROUND)
  if (due.length === 0) return []
  for (const batch of due) {
    batch.attempts += 1
    batch.next_attempt_at = now + RESERVATION_MS
  }
  write(outbox)
  return due
}

export function settleBatch(id: string, result: SendResult, now: number): void {
  const outbox = read()
  const batch = outbox.batches.find((candidate) => candidate.id === id)
  // Already settled by another tab, or deleted because consent was withdrawn.
  if (!batch) return

  // A duplicate key only proves the batch was saved if it had been sent before.
  if (result === 'saved' || (result === 'duplicate' && batch.attempts > 1)) {
    outbox.batches = outbox.batches.filter((candidate) => candidate !== batch)
  } else {
    if (result !== 'retry') batch.rejections += 1
    const delay = Math.min(FIRST_RETRY_MS * 2 ** (batch.attempts - 1), MAX_RETRY_MS)
    batch.next_attempt_at = batch.rejections >= MAX_REJECTIONS ? null : now + delay
  }
  write(outbox)
}

/** When the next batch is due, or null if none is waiting. */
export function nextBatchDueAt(): number | null {
  const times = read().batches.flatMap((batch) => batch.next_attempt_at ?? [])
  return times.length > 0 ? Math.min(...times) : null
}

export function countPending(): number {
  return read().pending.length
}

export function getStoredEvents(): EventRecord[] {
  const { batches, pending } = read()
  return [...batches.flatMap((batch) => batch.events), ...pending]
}
