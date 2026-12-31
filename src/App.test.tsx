import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { App } from './App.tsx'
import { QUESTIONS } from './quiz/questions.ts'
import type { Question } from './quiz/types.ts'

function setup() {
  const user = userEvent.setup()
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  return user
}

/** Several prompts share the same wording, so match on the query as well. */
function questionOnScreen(): Question {
  const prompt = screen.getByRole('heading', { level: 1 }).textContent
  const sql = screen.queryByLabelText('Query')?.textContent
  const match = QUESTIONS.find((question) => question.prompt === prompt && question.sql === (sql ?? undefined))
  if (!match) throw new Error(`Unknown question: ${prompt}`)
  return match
}

function radio(optionId: string): HTMLElement {
  const match = screen.getAllByRole('radio').find((input) => (input as HTMLInputElement).value === optionId)
  if (!match) throw new Error(`No option ${optionId}`)
  return match
}

async function answerAll(user: ReturnType<typeof userEvent.setup>) {
  for (let i = 0; i < QUESTIONS.length; i++) {
    await user.click(radio(questionOnScreen().correctOptionId))
    await user.click(screen.getByRole('button', { name: 'Check answer' }))
    await user.click(screen.getByRole('button', { name: /Next question|See results/ }))
  }
}

describe('App', () => {
  it('runs from start to results and lets you retry', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Start quiz' }))
    await answerAll(user)
    expect(screen.getByRole('heading', { name: 'You scored 15 out of 15' })).toHaveFocus()
    expect(within(screen.getByRole('table')).getAllByText('3 of 3')).toHaveLength(5)
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByText(/Question 1 of 15/)).toBeInTheDocument()
  })

  it('shows the hint, then the correct answer and explanation after a wrong answer', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Start quiz' }))
    const question = questionOnScreen()
    await user.click(screen.getByRole('button', { name: 'Show hint' }))
    expect(screen.getByText(question.hint)).toBeInTheDocument()
    await user.click(radio(question.correctOptionId === 'a' ? 'b' : 'a'))
    await user.click(screen.getByRole('button', { name: 'Check answer' }))
    expect(screen.getByRole('heading', { name: 'Not quite' })).toHaveFocus()
    expect(screen.getByText(question.explanation)).toBeInTheDocument()
    expect(radio(question.correctOptionId).closest('label')).toHaveTextContent('Correct answer')
  })

  it('can be answered with the keyboard alone', async () => {
    const user = setup()
    await user.tab()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
    while (!(document.activeElement instanceof HTMLInputElement)) await user.tab()
    await user.keyboard(' ')
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { name: /Correct|Not quite/ })).toHaveFocus()
    await user.tab()
    await user.keyboard('{Enter}')
    expect(screen.getByText(/Question 2 of 15/)).toBeInTheDocument()
  })

  it('copies the result when the browser has no share sheet', async () => {
    const user = setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: 'Start quiz' }))
    await answerAll(user)
    await user.click(screen.getByRole('button', { name: 'Share result' }))
    expect(await screen.findByText('Result copied to your clipboard.')).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('I scored 15 out of 15'))
  })
})
