import { useEffect, useRef, useState } from 'react'
import { score, scoreByTopic, type Answer } from '../quiz/quiz.ts'
import { shareScore } from '../quiz/share.ts'
import { trackShare } from '../tracking/quizTracking.ts'
import { TOPIC_LABELS } from '../quiz/types.ts'

export function ResultsScreen({ answers, onRetry }: { answers: readonly Answer[]; onRetry: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const sharing = useRef(false)
  const [message, setMessage] = useState('')
  const total = score(answers)

  useEffect(() => headingRef.current?.focus(), [])

  async function handleShare() {
    if (sharing.current) return
    sharing.current = true
    setMessage('')
    const result = await shareScore(total, answers.length)
    sharing.current = false
    if (result.status === 'failed') setMessage("Your browser couldn't share or copy the result.")
    if (result.status === 'shared') {
      trackShare(result.method, total)
      setMessage(result.method === 'clipboard' ? 'Result copied to your clipboard.' : 'Result shared.')
    }
  }

  return (
    <section>
      <h1 ref={headingRef} tabIndex={-1}>
        You scored {total} out of {answers.length}
      </h1>
      <table>
        <caption>Score by topic</caption>
        <thead>
          <tr>
            <th scope="col">Topic</th>
            <th scope="col">Correct</th>
          </tr>
        </thead>
        <tbody>
          {scoreByTopic(answers).map((entry) => (
            <tr key={entry.topic}>
              <th scope="row">{TOPIC_LABELS[entry.topic]}</th>
              <td>
                {entry.correct} of {entry.total}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="actions">
        <button type="button" className="button primary" onClick={onRetry}>
          Try again
        </button>
        <button type="button" className="button" onClick={handleShare}>
          Share result
        </button>
      </div>
      <p role="status">{message}</p>
    </section>
  )
}
