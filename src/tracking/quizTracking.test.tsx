import { act, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setConsent } from '../consent/consent.ts'
import { QUESTIONS } from '../quiz/questions.ts'
import { answerAll, questionOnScreen, radio, setup } from '../test/quizHelpers.tsx'
import { getVisitorId } from './identity.ts'
import { getStoredEvents } from './outbox.ts'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {})
})

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const names = () => getStoredEvents().map((event) => event.event_name)

describe('one full run', () => {
  it('produces the expected sequence of events, once each', async () => {
    setConsent('accepted')
    const user = setup()
    await user.click(button('Start quiz'))
    await answerAll(user)
    await user.click(button('Share result'))
    await screen.findByText('Result copied to your clipboard.')

    const events = getStoredEvents()
    expect(names()).toEqual([
      'quiz_started',
      ...QUESTIONS.flatMap(() => ['question_viewed', 'question_answered']),
      'quiz_completed',
      'quiz_shared',
    ])
    expect(events[0]?.properties).toEqual({ question_count: 15, is_retry: false })
    expect(events.at(-2)?.properties).toEqual({ score: 15, question_count: 15, duration_ms: expect.any(Number) })
    expect(events.at(-1)?.properties).toEqual({ method: 'clipboard', score: 15 })

    // Every question is viewed and answered at the same position, in order.
    for (let i = 0; i < 15; i++) {
      const viewed = events[1 + i * 2]?.properties
      expect(viewed).toMatchObject({ position: i + 1 })
      expect(events[2 + i * 2]?.properties).toMatchObject({ ...viewed, is_correct: true })
    }

    for (const key of ['visitor_id', 'session_id', 'attempt_id'] as const) {
      expect(new Set(events.map((event) => event[key])).size).toBe(1)
      expect(events[0]?.[key]).toMatch(UUID)
    }
    expect(new Set(events.map((event) => event.event_id)).size).toBe(events.length)
    const times = events.map((event) => event.occurred_at)
    expect(new Set(times).size).toBe(times.length)
    expect([...times].sort()).toEqual(times)
  })
})

describe('single events', () => {
  it('has exactly the agreed fields', async () => {
    setConsent('accepted')
    const user = setup()
    await user.click(button('Start quiz'))
    expect(getStoredEvents()[0]).toEqual({
      event_id: expect.stringMatching(UUID),
      event_name: 'quiz_started',
      schema_version: 1,
      occurred_at: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/),
      visitor_id: getVisitorId(),
      session_id: expect.stringMatching(UUID),
      attempt_id: expect.stringMatching(UUID),
      app_version: __APP_VERSION__,
      device_type: 'desktop',
      referrer_domain: null,
      utm_source: null,
      is_test: true,
      properties: { question_count: 15, is_retry: false },
    })
  })

  it('records a hint, a wrong answer and the time taken', async () => {
    setConsent('accepted')
    const user = setup()
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000)
    await user.click(button('Start quiz'))
    const question = questionOnScreen()
    const wrong = question.correctOptionId === 'a' ? 'b' : 'a'
    await user.click(button('Show hint'))
    await user.click(radio(wrong))
    clock.mockReturnValue(4500.4)
    await user.click(button('Check answer'))

    expect(names()).toEqual(['quiz_started', 'question_viewed', 'hint_used', 'question_answered'])
    expect(getStoredEvents()[2]?.properties).toEqual({ question_id: question.id, position: 1 })
    expect(getStoredEvents()[3]?.properties).toEqual({
      question_id: question.id,
      position: 1,
      topic: question.topic,
      difficulty: question.difficulty,
      selected_option_id: wrong,
      is_correct: false,
      time_to_answer_ms: 3500,
      used_hint: true,
    })
  })

  it('ignores a second click in the same tick', async () => {
    setConsent('accepted')
    setup()
    const start = button('Start quiz')
    act(() => {
      start.click()
      start.click()
    })
    const hint = button('Show hint')
    act(() => {
      hint.click()
      hint.click()
    })
    expect(names()).toEqual(['quiz_started', 'question_viewed', 'hint_used'])
  })

  it('gives a retry a new attempt id in the same session', async () => {
    setConsent('accepted')
    const user = setup()
    await user.click(button('Start quiz'))
    await answerAll(user)
    await user.click(button('Try again'))
    const starts = getStoredEvents().filter((event) => event.event_name === 'quiz_started')
    expect(starts.map((event) => event.properties)).toEqual([
      { question_count: 15, is_retry: false },
      { question_count: 15, is_retry: true },
    ])
    expect(starts[0]?.attempt_id).not.toBe(starts[1]?.attempt_id)
    expect(starts[0]?.session_id).toBe(starts[1]?.session_id)
  })

  it('does not record a share that was cancelled', async () => {
    setConsent('accepted')
    const user = setup()
    await user.click(button('Start quiz'))
    await answerAll(user)
    const share = vi.fn().mockRejectedValue(new DOMException('Cancelled', 'AbortError'))
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
    await user.click(button('Share result'))
    Reflect.deleteProperty(navigator, 'share')
    expect(share).toHaveBeenCalledOnce()
    expect(names()).not.toContain('quiz_shared')
  })
})

describe('consent during a quiz', () => {
  it('starts with the next attempt when accepted partway through', async () => {
    const user = setup()
    await user.click(button('Start quiz'))
    await user.click(button('Accept'))
    await answerAll(user)
    expect(names()).toEqual([])
    expect(getVisitorId()).toBeNull()
    await user.click(button('Try again'))
    expect(names()).toEqual(['quiz_started', 'question_viewed'])
  })

  it('stops for good when withdrawn, even if accepted again in the same attempt', async () => {
    setConsent('accepted')
    const user = setup()
    await user.click(button('Start quiz'))
    act(() => setConsent('declined'))
    expect(Object.keys(localStorage)).toEqual(['sqlquiz.consent'])
    await user.click(button('Show hint'))
    act(() => setConsent('accepted'))
    await answerAll(user)
    expect(Object.keys(localStorage)).toEqual(['sqlquiz.consent'])
  })
})

it('keeps the quiz working when tracking fails', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  setConsent('accepted')
  const user = setup()
  await user.click(button('Start quiz'))
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Full', 'QuotaExceededError')
  })
  await answerAll(user)
  expect(screen.getByRole('heading', { name: 'You scored 15 out of 15' })).toBeInTheDocument()
})

it('shows the visitor id on the privacy page until consent is withdrawn', async () => {
  setConsent('accepted')
  const user = setup()
  await user.click(button('Start quiz'))
  const visitorId = getVisitorId() as string
  await user.click(screen.getByRole('link', { name: 'Privacy' }))
  expect(await screen.findByText(visitorId)).toBeInTheDocument()
  act(() => setConsent('declined'))
  expect(screen.queryByText(visitorId)).not.toBeInTheDocument()
})
