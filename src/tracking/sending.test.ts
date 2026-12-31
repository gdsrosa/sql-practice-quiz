import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setConsent } from '../consent/consent.ts'
import type { EventRecord } from './events.ts'
import { getStoredEvents } from './outbox.ts'
import { startSending } from './sender.ts'
import { track } from './track.ts'

const MINUTE = 60_000
const fetchMock = vi.fn<typeof fetch>()
let stop: (() => void) | undefined

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2030-01-01T12:00:00Z') })
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co/')
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test')
  fetchMock.mockReset().mockImplementation(async () => new Response(null, { status: 201 }))
  vi.stubGlobal('fetch', fetchMock)
  setConsent('accepted')
})

afterEach(() => {
  stop?.()
  stop = undefined
  vi.useRealTimers()
})

function addHints(count: number) {
  for (let i = 1; i <= count; i++) {
    track({ event_name: 'hint_used', properties: { question_id: 'q', position: i } }, null)
  }
}

const bodies = () => fetchMock.mock.calls.map(([, init]) => init?.body as string)
const sentIds = () => bodies().flatMap((body) => (JSON.parse(body) as EventRecord[]).map((event) => event.event_id))
const reply = (status: number, body: object = {}) => async () => new Response(JSON.stringify(body), { status })

describe('sending', () => {
  it('waits briefly, then sends one batch and clears it', async () => {
    addHints(3)
    expect(fetchMock).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(5000)
    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe('https://example.supabase.co/rest/v1/events')
    expect(init).toMatchObject({ method: 'POST', keepalive: true, headers: { apikey: 'sb_publishable_test' } })
    expect(sentIds()).toHaveLength(3)
    expect(getStoredEvents()).toEqual([])
  })

  it('sends straight away once 10 events are waiting', async () => {
    addHints(10)
    await vi.advanceTimersByTimeAsync(0)
    expect(sentIds()).toHaveLength(10)
  })

  it('sends when the page is hidden, without sending twice', async () => {
    stop = startSending()
    addHints(2)
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('pagehide'))
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(sentIds()).toHaveLength(2)
  })

  it('sends events left over from an earlier visit', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Offline'))
    addHints(1)
    await vi.advanceTimersByTimeAsync(5000)
    vi.clearAllTimers()
    vi.setSystemTime(Date.now() + 60 * MINUTE)
    stop = startSending()
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(getStoredEvents()).toEqual([])
  })
})

describe('failures', () => {
  it.each([
    ['a network error', () => Promise.reject(new TypeError('Offline'))],
    ['a server error', reply(503)],
    ['rate limiting', reply(429)],
  ])('keeps the batch and resends it unchanged after %s', async (_name, failure) => {
    fetchMock.mockImplementationOnce(failure).mockImplementationOnce(failure)
    addHints(2)
    await vi.advanceTimersByTimeAsync(5000)
    expect(getStoredEvents()).toHaveLength(2)

    // A new event must not join the batch that already went out.
    addHints(1)
    await vi.advanceTimersByTimeAsync(MINUTE)
    const first = bodies()[0]
    expect(bodies().filter((body) => body === first)).toHaveLength(3)
    expect(new Set(sentIds()).size).toBe(3)
    expect(getStoredEvents()).toEqual([])
  })

  it('waits longer after each failure', async () => {
    fetchMock.mockImplementation(reply(503))
    addHints(1)
    const times: number[] = []
    fetchMock.mockImplementation(async () => {
      times.push(Date.now())
      return new Response(null, { status: 503 })
    })
    await vi.advanceTimersByTimeAsync(5000 + 35_000)
    expect(times.slice(1).map((time, i) => time - (times[i] as number))).toEqual([5000, 10_000, 20_000])
  })

  it('treats a duplicate key on a resent batch as saved', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Reply lost')).mockImplementationOnce(reply(409, { code: '23505' }))
    addHints(1)
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(getStoredEvents()).toEqual([])
  })

  it('does not treat a duplicate key on the first send as saved', async () => {
    fetchMock.mockImplementationOnce(reply(409, { code: '23505' }))
    addHints(1)
    await vi.advanceTimersByTimeAsync(5000)
    expect(getStoredEvents()).toHaveLength(1)
  })

  it('stops resending a rejected batch after 5 tries, and still sends later events', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    fetchMock.mockImplementation(reply(400, { code: '23514' }))
    addHints(1)
    await vi.advanceTimersByTimeAsync(60 * MINUTE)
    expect(fetchMock).toHaveBeenCalledTimes(5)

    fetchMock.mockImplementation(reply(201))
    addHints(1)
    await vi.advanceTimersByTimeAsync(60 * MINUTE)
    expect(fetchMock).toHaveBeenCalledTimes(6)
    expect(getStoredEvents()).toHaveLength(1)
  })

  it('stores at most 1000 events, dropping the oldest', () => {
    vi.stubEnv('VITE_SUPABASE_URL', '')
    vi.spyOn(console, 'info').mockImplementation(() => {})
    addHints(1005)
    expect(getStoredEvents()).toHaveLength(1000)
    expect(getStoredEvents()[0]?.properties).toMatchObject({ position: 6 })
  })
})

describe('withdrawing consent', () => {
  it('sends nothing more and does not bring back a batch that was in flight', async () => {
    let fail: (error: Error) => void = () => {}
    fetchMock.mockImplementationOnce(() => new Promise((_resolve, reject) => (fail = reject)))
    stop = startSending()
    addHints(1)
    await vi.advanceTimersByTimeAsync(5000)
    addHints(1)
    setConsent('declined')
    fail(new TypeError('Offline'))
    await vi.advanceTimersByTimeAsync(60 * MINUTE)
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(Object.keys(localStorage)).toEqual(['sqlquiz.consent'])
  })
})

describe('sessions', () => {
  it('starts a new one after 30 minutes without events, keeping the visitor', () => {
    addHints(1)
    vi.setSystemTime(Date.now() + 30 * MINUTE - 1000)
    addHints(1)
    // Counted from the last event, not from the start of the session.
    vi.setSystemTime(Date.now() + 30 * MINUTE)
    addHints(1)
    const [first, second, third] = getStoredEvents()
    expect(second?.session_id).toBe(first?.session_id)
    expect(third?.session_id).not.toBe(first?.session_id)
    expect(third?.visitor_id).toBe(first?.visitor_id)
  })
})
