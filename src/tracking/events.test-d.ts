// Compile-time checks, run by `npm run typecheck`: each marked call must fail to compile.
import { track } from './track.ts'

export function invalidEvents() {
  track({ event_name: 'hint_used', properties: { question_id: 'q', position: 1 } }, null)

  // @ts-expect-error Unknown event name
  track({ event_name: 'quiz_abandoned', properties: {} }, null)
  // @ts-expect-error Missing property
  track({ event_name: 'hint_used', properties: { question_id: 'q' } }, null)
  // @ts-expect-error Wrong property type
  track({ event_name: 'hint_used', properties: { question_id: 'q', position: '1' } }, null)
  // @ts-expect-error Properties of another event
  track({ event_name: 'quiz_shared', properties: { question_id: 'q', position: 1 } }, null)
  // @ts-expect-error Extra property
  track({ event_name: 'hint_used', properties: { question_id: 'q', position: 1, email: 'x' } }, null)
}
