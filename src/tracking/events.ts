import type { ShareMethod } from '../quiz/share.ts'
import type { Difficulty, OptionId, Topic } from '../quiz/types.ts'
import type { DeviceType } from './pageContext.ts'

/** Raise this when the meaning or shape of any event changes. */
export const SCHEMA_VERSION = 1

interface EventProperties {
  quiz_started: { question_count: number; is_retry: boolean }
  question_viewed: { question_id: string; position: number; topic: Topic; difficulty: Difficulty }
  hint_used: { question_id: string; position: number }
  question_answered: {
    question_id: string
    position: number
    topic: Topic
    difficulty: Difficulty
    selected_option_id: OptionId
    is_correct: boolean
    time_to_answer_ms: number
    used_hint: boolean
  }
  quiz_completed: { score: number; question_count: number; duration_ms: number }
  quiz_shared: { method: ShareMethod; score: number }
}

export type EventName = keyof EventProperties

/** Discriminated by event_name, so the wrong properties for an event do not compile. */
export type QuizEvent = {
  [Name in EventName]: { event_name: Name; properties: EventProperties[Name] }
}[EventName]

/** One row of the events table, without received_at, which the server sets. */
export type EventRecord = QuizEvent & {
  event_id: string
  schema_version: number
  occurred_at: string
  visitor_id: string
  session_id: string
  attempt_id: string | null
  app_version: string
  device_type: DeviceType
  referrer_domain: string | null
  utm_source: string | null
  is_test: boolean
}
