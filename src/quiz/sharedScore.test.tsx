import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { setConsent } from '../consent/consent.ts'
import { setup } from '../test/quizHelpers.tsx'
import { getStoredEvents } from '../tracking/outbox.ts'
import { buildShareUrl, parseSharedScore } from './sharedScore.ts'

const open = (url: string) => window.history.replaceState(null, '', url)
const challenge = (score: number) => screen.queryByText(`“I scored ${score} out of 15. Can you beat it?”`)

describe('share link', () => {
  it('carries the score and a campaign tag, but no flags from the current address', () => {
    open('/quiz/?test=1&utm_source=linkedin#/')
    expect(buildShareUrl(11)).toBe(`${window.location.origin}/quiz/?utm_source=share#/shared/11`)
  })

  it.each([
    ['#/shared/0', 0],
    ['#/shared/15', 15],
    ['#/shared/16', null],
    ['#/shared/-1', null],
    ['#/shared/1.5', null],
    ['#/shared/<b>1</b>', null],
    ['#/shared/', null],
    ['#/privacy', null],
    ['', null],
  ])('reads %s as %s', (hash, expected) => {
    expect(parseSharedScore(hash)).toBe(expected)
  })
})

describe('opening a shared link', () => {
  it("shows the friend's score, also after visiting the privacy page", async () => {
    open('/?utm_source=share#/shared/11')
    const user = setup()
    expect(challenge(11)).toBeVisible()
    await user.click(screen.getByRole('link', { name: 'Privacy' }))
    await user.click(await screen.findByRole('link', { name: 'Back to the quiz' }))
    expect(await screen.findByRole('button', { name: 'Start quiz' })).toBeVisible()
    expect(challenge(11)).toBeVisible()
  })

  it('shows no challenge on the normal page or for an impossible score', () => {
    open('/#/shared/99')
    setup()
    expect(screen.getByRole('button', { name: 'Start quiz' })).toBeVisible()
    expect(screen.queryByText(/A friend sent you/)).not.toBeInTheDocument()
  })

  it('records where the attempt came from, but not the score in the link', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    setConsent('accepted')
    open('/?utm_source=share#/shared/11')
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Start quiz' }))
    expect(getStoredEvents()[0]).toMatchObject({ event_name: 'quiz_started', utm_source: 'share' })
    expect(JSON.stringify(getStoredEvents())).not.toContain('shared/11')
  })
})
