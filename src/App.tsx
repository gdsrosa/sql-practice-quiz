import { QuestionScreen } from './components/QuestionScreen.tsx'
import { ResultsScreen } from './components/ResultsScreen.tsx'
import { StartScreen } from './components/StartScreen.tsx'
import { currentQuestion } from './quiz/quiz.ts'
import { useQuiz } from './quiz/useQuiz.ts'

export function App() {
  const { state, start, showHint, answer, next } = useQuiz()

  return (
    <div className="page">
      <header className="site-header">SQL Practice Quiz</header>
      <main>
        {state.screen === 'start' && <StartScreen onStart={start} />}
        {(state.screen === 'question' || state.screen === 'feedback') && (
          <QuestionScreen
            key={currentQuestion(state).id}
            question={currentQuestion(state)}
            position={state.index + 1}
            total={state.questions.length}
            hintShown={state.usedHint}
            answer={state.screen === 'feedback' ? state.answers.at(-1) : undefined}
            onHint={showHint}
            onAnswer={answer}
            onNext={next}
          />
        )}
        {state.screen === 'results' && <ResultsScreen answers={state.answers} onRetry={start} />}
      </main>
    </div>
  )
}
