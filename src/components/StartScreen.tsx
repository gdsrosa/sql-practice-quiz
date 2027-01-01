import { QUESTIONS } from '../quiz/questions.ts'
import { TOPICS, TOPIC_LABELS } from '../quiz/types.ts'

interface Props {
  /** Set when the visitor opened a link that a friend shared. */
  friendScore: number | null
  onStart: () => void
}

export function StartScreen({ friendScore, onStart }: Props) {
  return (
    <section>
      <h1>Practise your SQL</h1>
      {friendScore !== null && (
        <p className="challenge">
          A friend sent you a challenge:{' '}
          <strong>
            “I scored {friendScore} out of {QUESTIONS.length}. Can you beat it?”
          </strong>
        </p>
      )}
      <p>
        Answer {QUESTIONS.length} multiple-choice questions of mixed difficulty, in a random order. You get an
        explanation after each one.
      </p>
      <h2>Topics</h2>
      <ul>
        {TOPICS.map((topic) => (
          <li key={topic}>{TOPIC_LABELS[topic]}</li>
        ))}
      </ul>
      <button type="button" className="button primary" onClick={onStart}>
        Start quiz
      </button>
    </section>
  )
}
