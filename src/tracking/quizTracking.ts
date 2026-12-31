import { getConsent } from '../consent/consent.ts'
import { currentQuestion, score, type QuizAction, type QuizState } from '../quiz/quiz.ts'
import type { ShareMethod } from '../quiz/share.ts'
import { ensureVisitorId, getVisitorId } from './identity.ts'
import { track } from './track.ts'

interface Attempt {
  id: string
  visitorId: string
  startedAt: number
  questionShownAt: number
}

/** Null when the current attempt is not tracked, for example because it began without consent. */
let attempt: Attempt | null = null

function beginAttempt(): void {
  attempt = null
  if (getConsent() !== 'accepted') return
  try {
    const now = performance.now()
    attempt = { id: crypto.randomUUID(), visitorId: ensureVisitorId(), startedAt: now, questionShownAt: now }
  } catch {
    // The browser refuses to store ids, so this attempt is not tracked.
  }
}

/** Withdrawing consent deletes the visitor id, which ends tracking of the attempt even if consent is given again. */
function trackedAttempt(): Attempt | null {
  if (attempt && attempt.visitorId !== getVisitorId()) attempt = null
  return attempt
}

/** Call once for each action that changed the quiz state. */
export function trackQuizAction(action: QuizAction, previous: QuizState, next: QuizState): void {
  if (action.type === 'start') {
    beginAttempt()
    if (attempt && next.screen === 'question') {
      track(
        {
          event_name: 'quiz_started',
          properties: { question_count: next.questions.length, is_retry: previous.screen === 'results' },
        },
        attempt.id,
      )
    }
  }

  const current = trackedAttempt()
  if (!current) return

  switch (next.screen) {
    case 'question': {
      const question = currentQuestion(next)
      const position = next.index + 1
      if (action.type === 'use_hint') {
        track({ event_name: 'hint_used', properties: { question_id: question.id, position } }, current.id)
        return
      }
      current.questionShownAt = performance.now()
      track(
        {
          event_name: 'question_viewed',
          properties: { question_id: question.id, position, topic: question.topic, difficulty: question.difficulty },
        },
        current.id,
      )
      return
    }

    case 'feedback': {
      const answer = next.answers.at(-1)
      if (!answer) return
      track(
        {
          event_name: 'question_answered',
          properties: {
            question_id: answer.question.id,
            position: next.index + 1,
            topic: answer.question.topic,
            difficulty: answer.question.difficulty,
            selected_option_id: answer.selectedOptionId,
            is_correct: answer.isCorrect,
            time_to_answer_ms: Math.round(performance.now() - current.questionShownAt),
            used_hint: answer.usedHint,
          },
        },
        current.id,
      )
      return
    }

    case 'results':
      track(
        {
          event_name: 'quiz_completed',
          properties: {
            score: score(next.answers),
            question_count: next.answers.length,
            duration_ms: Math.round(performance.now() - current.startedAt),
          },
        },
        current.id,
      )
      return

    case 'start':
      return
  }
}

/** Call after a share or copy has succeeded. */
export function trackShare(method: ShareMethod, finalScore: number): void {
  const current = trackedAttempt()
  if (current) track({ event_name: 'quiz_shared', properties: { method, score: finalScore } }, current.id)
}
