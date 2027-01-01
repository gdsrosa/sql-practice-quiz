import { useEffect, useRef, type ReactNode } from 'react'
import { useConsent } from '../consent/consent.ts'
import { getVisitorId } from '../tracking/identity.ts'

/** Update this date whenever the meaning of this page changes. */
const LAST_UPDATED = '1 January 2027'

export function PrivacyPage() {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const visitorId = useConsent() === 'accepted' ? getVisitorId() : null
  useEffect(() => headingRef.current?.focus(), [])

  return (
    <article>
      <h1 ref={headingRef} tabIndex={-1}>
        Privacy
      </h1>
      <p>Last updated: {LAST_UPDATED}</p>

      <h2>In short</h2>
      <ul>
        <li>Your quiz activity is recorded only if you accept. The quiz works the same if you decline.</li>
        <li>It is linked to a random ID, not to your name or email address.</li>
        <li>There are no adverts, and your data is never sold.</li>
        <li>You can change your mind at any time, and ask for your data to be deleted.</li>
      </ul>

      <h2>Who is responsible</h2>
      <p>
        I'm Gabriel Rosa. I run this quiz as a personal project, and I'm responsible for your data (the “controller” in
        data protection law). You can contact me at <Email />.
      </p>

      <h2>What is collected if you accept</h2>
      <ul>
        <li>What you do in the quiz: starting, viewing questions, using hints, answering, finishing and sharing</li>
        <li>The answers you choose, whether they are correct, your score and how long you take</li>
        <li>Random IDs for your browser, your visit and each quiz attempt</li>
        <li>The time of each action, and the version of the app</li>
        <li>Whether your device is a mobile, tablet or desktop</li>
        <li>The domain of the site that linked you here, such as “www.example.com”, but not the full address</li>
        <li>A campaign tag, if the link you followed had one. Links shared from the results screen have the tag “share”</li>
        <li>Whether the visit was marked as a test</li>
      </ul>
      <p>
        The random IDs don't say who you are, but they do link actions from the same browser. Data protection law
        therefore treats this as personal data, and so do I. If you accept partway through a quiz, recording starts with
        your next attempt.
      </p>

      <h2>What is not collected</h2>
      <p>
        My records never include your name, email address, IP address, location, full browser details or anything you
        type. I don't use advertising, cookies or tracking across other sites.
      </p>

      <h2>Why it is collected, and the legal basis</h2>
      <p>I use it only to:</p>
      <ul>
        <li>find questions that are too hard, too easy or unclear</li>
        <li>see where people stop, and whether they try again or share the quiz</li>
        <li>practise data analysis and show that work in my portfolio, using only combined figures, never the records of one visitor</li>
      </ul>
      <p>
        The legal basis is your consent (Article 6(1)(a) of the GDPR). You don't have to give it, and nothing happens if
        you don't. Your data isn't used to make automated decisions about you or to build a profile of you.
      </p>

      <h2>What is stored in your browser</h2>
      <p>This site uses your browser's local storage, not cookies. It keeps:</p>
      <ul>
        <li>
          <strong>Your choice to accept or decline</strong>, and its date, so you aren't asked on every visit. This is
          the only item stored if you decline
        </li>
        <li>
          <strong>A random visitor ID</strong>, only if you accept and then start a quiz
        </li>
        <li>
          <strong>A random visit ID</strong>, only if you accept. It is replaced after 30 minutes without activity
        </li>
        <li>
          <strong>Activity waiting to be sent</strong>, only if you accept. It is removed once it has been saved
        </li>
      </ul>
      <p>
        The last three are deleted when you decline. Your choice lasts 12 months. The first time you visit after that,
        all four are deleted and you are asked again. The same happens if this notice changes in a way that needs your
        consent again. You can also delete them yourself by clearing this site's data in your browser settings.
      </p>

      <h2>Who else handles data</h2>
      <ul>
        <li>
          <strong>Supabase</strong> stores the recorded activity for me, under a{' '}
          <External href="https://supabase.com/legal/dpa">data processing agreement</External>. It uses other companies
          to provide its service, such as Amazon Web Services for hosting and Cloudflare for its network. Supabase
          publishes the <External href="https://supabase.com/legal/subprocessors">full list</External>.
        </li>
        <li>
          <strong>GitHub</strong> hosts this website.{' '}
          <External href="https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages">
            GitHub says
          </External>{' '}
          it logs the IP address of every visitor for security, whatever you choose here. I can't see those logs.
          GitHub explains its own use of data in its{' '}
          <External href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">
            privacy statement
          </External>
          .
        </li>
      </ul>
      <p>
        When your browser sends activity, Supabase and its network provider also receive your IP address, as happens with
        any internet connection, and may keep it in technical logs. It is not added to the quiz records. I don't share
        the records with anyone else, unless the law requires it.
      </p>

      <h2>Where it is stored</h2>
      <p>
        The database is in Ireland, in the European Union. I also download copies to my own computer to analyse them.
      </p>
      <p>
        Supabase's company is in Singapore, and it and its suppliers may handle some data, such as technical logs, in
        Singapore, the United States and other countries outside the European Economic Area. Some of these, including
        Singapore, don't have a European Commission decision saying that their laws protect data as well as EU law does.
        Supabase's agreement therefore includes the European Commission's standard contractual clauses, which require
        your data to be protected. You can read them through the agreement linked above, or ask me for a copy.
      </p>

      <h2>How long it is kept</h2>
      <ul>
        <li>
          <strong>In the database:</strong> 1 year from when it is received. Older records are deleted automatically every
          day
        </li>
        <li>
          <strong>In my downloaded copies:</strong> the same limit applies. Expired copies are removed when I next
          download the data, normally within a week
        </li>
        <li>
          <strong>Combined figures</strong> that can't be linked to a visitor may be kept for longer
        </li>
      </ul>

      <h2>How it is protected</h2>
      <p>
        Activity is sent over an encrypted connection. The website can add records but can't read, change or delete
        them, and only I have access to the records and the downloaded copies. No system is perfectly secure, which is
        one reason so little is collected.
      </p>

      <h2>Changing your mind</h2>
      <p>
        Use “Change tracking choice” at the bottom of any page. Declining stops recording straight away and deletes the
        IDs and any waiting activity from your browser. It doesn't affect recording that was lawful before you changed
        your mind.
      </p>
      <p>
        Declining doesn't delete activity that was already sent. To have that deleted too, copy your visitor ID from the
        next section <strong>before</strong> you decline, then email it to me. Keep a note of the ID if you may want to
        do this later, because you get a new one each time you are asked again and accept.
      </p>

      <h2>Your rights</h2>
      <p>You can ask me to:</p>
      <ul>
        <li>give you a copy of your data, including in a format you can use elsewhere</li>
        <li>correct it if it is wrong</li>
        <li>delete it</li>
        <li>limit how I use it</li>
      </ul>
      <p>
        You can withdraw your consent at any time. You would also have the right to object if I used your data on the
        basis of my own interests, but I don't.
      </p>
      <p>
        To make a request, email <Email /> with your visitor ID. It is the only way to find your records, because I don't
        know who you are. Requests are free, and I'll reply within one month. I use your email address only to deal with
        your request.
      </p>
      {visitorId ? (
        <p>
          Your visitor ID: <code className="visitor-id">{visitorId}</code>
        </p>
      ) : (
        <p>You don't have a visitor ID. One is created when you accept and then start a quiz.</p>
      )}
      <p>
        You can also complain to the data protection authority where you live or work, or where you think the problem
        happened. Here is a{' '}
        <External href="https://www.edpb.europa.eu/about-edpb/about-edpb/members_en">
          list of authorities in the European Economic Area
        </External>
        . You don't need to contact me first, but I'd like the chance to put things right.
      </p>

      <h2>Children</h2>
      <p>
        The quiz isn't aimed at children. Anyone can use it, but if you are under 16, please choose Decline. If you think
        a child has accepted, contact me and I'll delete the records if you can give me the visitor ID.
      </p>

      <h2>Sharing your result</h2>
      <p>
        The share button creates a message and a link containing your score. Anyone with the link can see that score, but
        not your name, your visitor ID or your answers. You choose where to send it, and the app you use has its own
        privacy rules. The score in the link isn't recorded when someone opens it.
      </p>

      <h2>Changes to this page</h2>
      <p>
        If I change how your data is used, I'll update this page and its date. If I want to use it for a new purpose, I'll
        ask for your consent again first.
      </p>

      <p>
        <a href="#/">Back to the quiz</a>
      </p>
    </article>
  )
}

function Email() {
  return <a href="mailto:gabrieldsrosa1@icloud.com">gabrieldsrosa1@icloud.com</a>
}

/** Opens in a new tab, because leaving the page would lose an unfinished quiz. */
function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children} (opens in a new tab)
    </a>
  )
}
