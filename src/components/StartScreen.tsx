import { QUESTIONS } from '../quiz/questions.ts'
import { TOPICS, TOPIC_LABELS } from '../quiz/types.ts'

export function StartScreen({ onStart }: { onStart: () => void }) {
  return (
    <section>
      <h1>Practise your SQL</h1>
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
