import { useCallback, useRef, useState } from 'react'
import { QUESTIONS } from './questions.ts'
import { INITIAL_STATE, quizReducer, shuffle, type QuizAction, type QuizState } from './quiz.ts'
import type { OptionId } from './types.ts'

/**
 * Applies each action straight away rather than inside a React updater, which
 * StrictMode runs twice. A second click in the same tick sees the new state
 * and is ignored, so one real action causes exactly one transition.
 */
export function useQuiz() {
  const [state, setState] = useState<QuizState>(INITIAL_STATE)
  const latest = useRef<QuizState>(INITIAL_STATE)

  const apply = useCallback((action: QuizAction) => {
    const next = quizReducer(latest.current, action)
    if (next === latest.current) return
    latest.current = next
    setState(next)
  }, [])

  const start = useCallback(() => apply({ type: 'start', questions: shuffle(QUESTIONS) }), [apply])
  const showHint = useCallback(() => apply({ type: 'use_hint' }), [apply])
  const answer = useCallback((optionId: OptionId) => apply({ type: 'answer', optionId }), [apply])
  const next = useCallback(() => apply({ type: 'next' }), [apply])

  return { state, start, showHint, answer, next }
}
