import { useEffect, useRef } from 'react'
import { useConsent } from '../consent/consent.ts'
import { getVisitorId } from '../tracking/identity.ts'

export function PrivacyPage() {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const visitorId = useConsent() === 'accepted' ? getVisitorId() : null
  useEffect(() => headingRef.current?.focus(), [])

  return (
    <article>
      <h1 ref={headingRef} tabIndex={-1}>
        Privacy
      </h1>
      <p>
        This quiz records activity only if you accept. If you decline or haven't chosen, it sends no activity and stores
        no visitor ID.
      </p>

      <h2>What is collected if you accept</h2>
      <ul>
        <li>What you do in the quiz: starting, viewing questions, using hints, answering, finishing and sharing</li>
        <li>The answers you choose, your score and how long you take</li>
        <li>Random IDs for your browser, your visit and each quiz attempt</li>
        <li>The time of each action and the version of the app</li>
        <li>Whether your device is a mobile, tablet or desktop</li>
        <li>The domain of the site that linked you here, and a campaign tag if the link had one</li>
      </ul>
      <p>If you accept partway through a quiz, recording starts with your next attempt.</p>

      <h2>What is not collected</h2>
      <p>
        The quiz never records your name, email address, IP address, full browser details or anything you type. The
        companies that host the site and database, GitHub and Supabase, may process IP addresses in their own logs, as
        any web host can.
      </p>

      <h2>Why it is collected</h2>
      <p>
        To learn which questions are too hard or unclear and where people stop, and to practise analysing product data.
        The legal basis is your consent.
      </p>

      <h2>Where it is stored</h2>
      <p>
        In a Supabase database in Frankfurt, Germany. Copies may be exported to the site owner's computer for analysis.
      </p>

      <h2>How long it is kept</h2>
      <p>For up to 1 year after it is recorded. This applies to the database and to any exported copies.</p>

      <h2>What stays in your browser</h2>
      <p>
        Your choice to accept or decline is saved so you aren't asked again. If you accept, your browser also keeps the
        random visitor and visit IDs, and any activity waiting to be sent.
      </p>

      <h2>Changing your mind</h2>
      <p>
        Use “Change tracking choice” at the bottom of any page. Declining stops recording and deletes the IDs and any
        waiting activity from your browser. It does not delete activity that was already sent. To
        have that deleted too, copy your visitor ID from the section below before you decline.
      </p>

      <h2>Contact</h2>
      <p>
        For questions or requests about your data, contact Gabriel Rosa at{' '}
        <a href="mailto:gabrieldsrosa1@icloud.com">gabrieldsrosa1@icloud.com</a>. Include your visitor ID, because it is
        the only way to find your activity.
      </p>
      {visitorId ? (
        <p>
          Your visitor ID: <code className="visitor-id">{visitorId}</code>
        </p>
      ) : (
        <p>You don't have a visitor ID. One is created when you accept and then start a quiz.</p>
      )}

      <p>
        <a href="#/">Back to the quiz</a>
      </p>
    </article>
  )
}
