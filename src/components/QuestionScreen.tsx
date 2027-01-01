import { useEffect, useRef, useState } from 'react'
import type { Answer } from '../quiz/quiz.ts'
import { TOPIC_LABELS, type OptionId, type Question } from '../quiz/types.ts'
import { highlightSql } from './highlightSql.ts'

interface Props {
  question: Question
  position: number
  total: number
  hintShown: boolean
  /** Set once the question has been answered. */
  answer: Answer | undefined
  onHint: () => void
  onAnswer: (optionId: OptionId) => void
  onNext: () => void
}

export function QuestionScreen({ question, position, total, hintShown, answer, onHint, onAnswer, onNext }: Props) {
  const [selected, setSelected] = useState<OptionId | null>(null)
  const promptRef = useRef<HTMLHeadingElement>(null)
  const feedbackRef = useRef<HTMLHeadingElement>(null)
  const answered = answer !== undefined

  // Move focus with the content so keyboard and screen reader users keep their place.
  useEffect(() => {
    ;(answered ? feedbackRef : promptRef).current?.focus()
  }, [answered])

  return (
    <section>
      <p className="meta">
        Question {position} of {total} · {TOPIC_LABELS[question.topic]} ·{' '}
        <span className="capitalize">{question.difficulty}</span>
      </p>
      <progress value={answered ? position : position - 1} max={total} aria-label="Quiz progress" />

      <h1 ref={promptRef} tabIndex={-1} id="prompt" className="prompt">
        {question.prompt}
      </h1>

      {question.kind === 'output' && <CodeBlock label="Setup" code={question.setupSql} />}
      {question.sql !== undefined && <CodeBlock label="Query" code={question.sql} />}

      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (selected) onAnswer(selected)
        }}
      >
        <fieldset disabled={answered} aria-labelledby="prompt">
          {question.options.map((option) => (
            <label key={option.id} className={optionClass(option.id, question, answer)}>
              <input
                type="radio"
                name="option"
                value={option.id}
                checked={selected === option.id}
                onChange={() => setSelected(option.id)}
              />
              <span className={question.kind === 'output' ? 'option-text code' : 'option-text'}>{option.text}</span>
              {answered && option.id === question.correctOptionId && <strong className="tag">Correct answer</strong>}
              {answered && !answer.isCorrect && option.id === answer.selectedOptionId && (
                <strong className="tag">Your answer</strong>
              )}
            </label>
          ))}
        </fieldset>

        {!answered && (
          <div className="actions">
            <button type="submit" className="button primary" disabled={selected === null}>
              Check answer
            </button>
            {!hintShown && (
              <button type="button" className="button" onClick={onHint}>
                Show hint
              </button>
            )}
          </div>
        )}
      </form>

      <div role="status">
        {hintShown && (
          <p className="note">
            <strong>Hint:</strong> {question.hint}
          </p>
        )}
      </div>

      {answered && (
        <div className={answer.isCorrect ? 'feedback good' : 'feedback bad'}>
          <h2 ref={feedbackRef} tabIndex={-1}>
            {answer.isCorrect ? 'Correct' : 'Not quite'}
          </h2>
          <p>{question.explanation}</p>
          <button type="button" className="button primary" onClick={onNext}>
            {position === total ? 'See results' : 'Next question'}
          </button>
        </div>
      )}
    </section>
  )
}

function optionClass(id: OptionId, question: Question, answer: Answer | undefined): string {
  if (!answer) return 'option'
  if (id === question.correctOptionId) return 'option good'
  if (id === answer.selectedOptionId) return 'option bad'
  return 'option'
}

function CodeBlock({ label, code }: { label: string; code: string }) {
  return (
    <figure>
      <figcaption>{label}</figcaption>
      {/* Focusable so keyboard users can scroll long lines. */}
      <pre tabIndex={0} aria-label={label}>
        <code>
          {highlightSql(code).map((token, index) =>
            token.kind === 'plain' ? (
              token.text
            ) : (
              <span key={index} className={`sql-${token.kind}`}>
                {token.text}
              </span>
            ),
          )}
        </code>
      </pre>
    </figure>
  )
}
