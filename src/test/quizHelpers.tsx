import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { App } from '../App.tsx'
import { QUESTIONS } from '../quiz/questions.ts'
import type { Question } from '../quiz/types.ts'

export function setup() {
  const user = userEvent.setup()
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  return user
}

/** Several prompts share the same wording, so match on the query as well. */
export function questionOnScreen(): Question {
  const prompt = screen.getByRole('heading', { level: 1 }).textContent
  const sql = screen.queryByLabelText('Query')?.textContent
  const match = QUESTIONS.find((question) => question.prompt === prompt && question.sql === (sql ?? undefined))
  if (!match) throw new Error(`Unknown question: ${prompt}`)
  return match
}

export function radio(optionId: string): HTMLElement {
  const match = screen.getAllByRole('radio').find((input) => (input as HTMLInputElement).value === optionId)
  if (!match) throw new Error(`No option ${optionId}`)
  return match
}

export async function answerAll(user: ReturnType<typeof userEvent.setup>) {
  for (let i = 0; i < QUESTIONS.length; i++) {
    await user.click(radio(questionOnScreen().correctOptionId))
    await user.click(screen.getByRole('button', { name: 'Check answer' }))
    await user.click(screen.getByRole('button', { name: /Next question|See results/ }))
  }
}
