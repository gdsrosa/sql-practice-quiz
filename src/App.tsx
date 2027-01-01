import { useEffect, useRef, useState } from 'react'
import { ConsentNotice } from './components/ConsentNotice.tsx'
import { DownloadEvents } from './components/DownloadEvents.tsx'
import { PrivacyPage } from './components/PrivacyPage.tsx'
import { QuestionScreen } from './components/QuestionScreen.tsx'
import { ResultsScreen } from './components/ResultsScreen.tsx'
import { StartScreen } from './components/StartScreen.tsx'
import { setConsent, useConsent, type ConsentChoice } from './consent/consent.ts'
import { currentQuestion } from './quiz/quiz.ts'
import { useSharedScore } from './quiz/sharedScore.ts'
import { useQuiz } from './quiz/useQuiz.ts'
import { getSupabaseConfig } from './tracking/supabase.ts'
import { useHashRoute } from './useHashRoute.ts'

export function App() {
  const { state, start, showHint, answer, next } = useQuiz()
  const consent = useConsent()
  const route = useHashRoute()
  const friendScore = useSharedScore()
  const [reopened, setReopened] = useState(false)
  const [savedMessage, setSavedMessage] = useState('')
  const mainRef = useRef<HTMLElement>(null)
  const previousRoute = useRef(route)
  const changeChoiceRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    document.title = route === 'privacy' ? 'Privacy · SQL Practice Quiz' : 'SQL Practice Quiz'
    if (previousRoute.current === route) return
    previousRoute.current = route
    window.scrollTo(0, 0)
    // The privacy page focuses its own heading.
    if (route === 'quiz') mainRef.current?.focus({ preventScroll: true })
  }, [route])

  function choose(choice: ConsentChoice) {
    setConsent(choice)
    setSavedMessage(choice === 'accepted' ? 'Choice saved: accepted.' : 'Choice saved: declined.')
    // The notice is about to disappear, so put focus somewhere sensible.
    if (reopened) changeChoiceRef.current?.focus()
    else mainRef.current?.focus({ preventScroll: true })
    setReopened(false)
  }

  function reopenNotice() {
    setSavedMessage('')
    setReopened(true)
  }

  return (
    <div className="page">
      <header className="site-header">SQL Practice Quiz</header>
      {(consent === null || reopened) && (
        <ConsentNotice current={consent} takeFocus={reopened} onChoose={choose} />
      )}
      <main ref={mainRef} tabIndex={-1}>
        {route === 'privacy' && <PrivacyPage />}
        {/* Hidden rather than removed, so reading the privacy page keeps an unfinished answer. */}
        <div hidden={route === 'privacy'}>
          {state.screen === 'start' && <StartScreen friendScore={friendScore} onStart={start} />}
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
        </div>
      </main>
      <footer>
        <a href="#/privacy">Privacy</a>
        <button type="button" className="link" ref={changeChoiceRef} onClick={reopenNotice}>
          Change tracking choice
        </button>
        {import.meta.env.DEV && !getSupabaseConfig() && <DownloadEvents />}
        <span role="status">{savedMessage}</span>
      </footer>
    </div>
  )
}
