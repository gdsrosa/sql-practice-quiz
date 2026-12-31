import { TOPICS, type OptionId, type Question, type Topic } from './types.ts'

export interface Answer {
  question: Question
  selectedOptionId: OptionId
  isCorrect: boolean
  usedHint: boolean
}

interface AttemptState {
  questions: readonly Question[]
  index: number
  answers: readonly Answer[]
  usedHint: boolean
}

export type QuizState =
  | { screen: 'start' }
  | ({ screen: 'question' } & AttemptState)
  | ({ screen: 'feedback' } & AttemptState)
  | { screen: 'results'; answers: readonly Answer[] }

export type QuizAction =
  | { type: 'start'; questions: readonly Question[] }
  | { type: 'use_hint' }
  | { type: 'answer'; optionId: OptionId }
  | { type: 'next' }

export const INITIAL_STATE: QuizState = { screen: 'start' }

/** Returns the same object when an action does not apply, so callers can tell that nothing happened. */
export function quizReducer(state: QuizState, action: QuizAction): QuizState {
  switch (action.type) {
    case 'start':
      if (state.screen !== 'start' && state.screen !== 'results') return state
      if (action.questions.length === 0) return state
      return { screen: 'question', questions: action.questions, index: 0, answers: [], usedHint: false }

    case 'use_hint':
      if (state.screen !== 'question' || state.usedHint) return state
      return { ...state, usedHint: true }

    case 'answer': {
      if (state.screen !== 'question') return state
      const question = currentQuestion(state)
      const answer: Answer = {
        question,
        selectedOptionId: action.optionId,
        isCorrect: action.optionId === question.correctOptionId,
        usedHint: state.usedHint,
      }
      return { ...state, screen: 'feedback', answers: [...state.answers, answer] }
    }

    case 'next':
      if (state.screen !== 'feedback') return state
      if (state.index + 1 >= state.questions.length) return { screen: 'results', answers: state.answers }
      return { ...state, screen: 'question', index: state.index + 1, usedHint: false }
  }
}

export function currentQuestion(state: { questions: readonly Question[]; index: number }): Question {
  const question = state.questions[state.index]
  if (!question) throw new Error(`No question at index ${state.index}`)
  return question
}

/** Fisher-Yates shuffle that leaves the input unchanged. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j] as T, result[i] as T]
  }
  return result
}

export function score(answers: readonly Answer[]): number {
  return answers.filter((answer) => answer.isCorrect).length
}

export interface TopicScore {
  topic: Topic
  correct: number
  total: number
}

export function scoreByTopic(answers: readonly Answer[]): TopicScore[] {
  return TOPICS.map((topic) => {
    const inTopic = answers.filter((answer) => answer.question.topic === topic)
    return { topic, correct: score(inTopic), total: inTopic.length }
  }).filter((entry) => entry.total > 0)
}
