import { describe, expect, it } from 'vitest'
import { QUESTIONS } from './questions.ts'
import { INITIAL_STATE, quizReducer, score, scoreByTopic, shuffle, type QuizState } from './quiz.ts'
import type { OptionId, Question } from './types.ts'

const two = QUESTIONS.slice(0, 2)
const wrongOption = (question: Question): OptionId => (question.correctOptionId === 'a' ? 'b' : 'a')

function started(questions: readonly Question[] = two): QuizState {
  return quizReducer(INITIAL_STATE, { type: 'start', questions })
}

function play(isRight: (question: Question) => boolean) {
  let state = started(QUESTIONS)
  for (const question of QUESTIONS) {
    const optionId = isRight(question) ? question.correctOptionId : wrongOption(question)
    state = quizReducer(state, { type: 'answer', optionId })
    state = quizReducer(state, { type: 'next' })
  }
  if (state.screen !== 'results') throw new Error('Quiz did not finish')
  return state.answers
}

describe('quizReducer', () => {
  it('goes from start to question, feedback, next question and results', () => {
    let state = started()
    expect(state.screen).toBe('question')
    state = quizReducer(state, { type: 'answer', optionId: 'a' })
    expect(state.screen).toBe('feedback')
    state = quizReducer(state, { type: 'next' })
    expect(state).toMatchObject({ screen: 'question', index: 1 })
    state = quizReducer(state, { type: 'answer', optionId: 'a' })
    state = quizReducer(state, { type: 'next' })
    expect(state.screen).toBe('results')
  })

  it('returns the same state for actions that do not apply', () => {
    const question = started()
    expect(quizReducer(question, { type: 'next' })).toBe(question)
    expect(quizReducer(question, { type: 'start', questions: two })).toBe(question)
    const feedback = quizReducer(question, { type: 'answer', optionId: 'a' })
    expect(quizReducer(feedback, { type: 'answer', optionId: 'b' })).toBe(feedback)
    expect(quizReducer(feedback, { type: 'use_hint' })).toBe(feedback)
  })

  it('records a hint once and resets it for the next question', () => {
    const hinted = quizReducer(started(), { type: 'use_hint' })
    expect(quizReducer(hinted, { type: 'use_hint' })).toBe(hinted)
    const feedback = quizReducer(hinted, { type: 'answer', optionId: 'a' })
    expect(feedback).toMatchObject({ answers: [{ usedHint: true }] })
    expect(quizReducer(feedback, { type: 'next' })).toMatchObject({ usedHint: false })
  })

  it('starts a retry with no answers', () => {
    const results: QuizState = { screen: 'results', answers: play(() => true) }
    expect(quizReducer(results, { type: 'start', questions: two })).toMatchObject({ index: 0, answers: [] })
  })
})

describe('scoring', () => {
  it('scores all right and all wrong', () => {
    expect(score(play(() => true))).toBe(15)
    expect(score(play(() => false))).toBe(0)
  })

  it('scores by topic', () => {
    const byTopic = scoreByTopic(play((question) => question.topic === 'joins'))
    expect(byTopic).toHaveLength(5)
    for (const entry of byTopic) {
      expect(entry).toEqual({ topic: entry.topic, correct: entry.topic === 'joins' ? 3 : 0, total: 3 })
    }
  })
})

describe('shuffle', () => {
  it('keeps every item and leaves the input unchanged', () => {
    const input = [1, 2, 3, 4]
    const output = shuffle(input, () => 0)
    expect(output).not.toEqual(input)
    expect([...output].sort()).toEqual([1, 2, 3, 4])
    expect(input).toEqual([1, 2, 3, 4])
  })
})
