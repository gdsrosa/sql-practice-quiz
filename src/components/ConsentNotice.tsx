import { useEffect, useRef } from 'react'
import type { ConsentChoice } from '../consent/consent.ts'

interface Props {
  current: ConsentChoice | null
  /** True when opened from the footer, so focus should move here. */
  takeFocus: boolean
  onChoose: (choice: ConsentChoice) => void
}

export function ConsentNotice({ current, takeFocus, onChoose }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (takeFocus) headingRef.current?.focus()
  }, [takeFocus])

  return (
    <section className="notice" aria-labelledby="consent-heading">
      <h2 id="consent-heading" ref={headingRef} tabIndex={-1}>
        Can I record how you use this quiz?
      </h2>
      <p>
        I'm Gabriel Rosa, and I run this quiz. If you accept, I record your quiz activity, such as the answers you
        choose, with a random visitor ID. I use it to find questions that are too hard or unclear, to see where people
        stop, and to practise data analysis.
      </p>
      <p>
        The quiz works the same if you decline, and you can change your mind at any time at the bottom of the page. If
        you are under 16, please decline. <a href="#/privacy">Read the privacy page</a>
      </p>
      {current && (
        <p>
          Your current choice: <strong>{current === 'accepted' ? 'Accepted' : 'Declined'}</strong>
        </p>
      )}
      <div className="actions">
        <button type="button" className="button" onClick={() => onChoose('accepted')}>
          Accept
        </button>
        <button type="button" className="button" onClick={() => onChoose('declined')}>
          Decline
        </button>
      </div>
    </section>
  )
}
