import { act, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { answerAll, questionOnScreen, radio, setup } from '../test/quizHelpers.tsx'
import { getConsent, setConsent, TRACKING_KEY_PREFIX } from './consent.ts'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

const notice = () => screen.queryByRole('region', { name: /Can I record/ })
const button = (name: string) => screen.getByRole('button', { name })

describe('consent notice', () => {
  it('gives Accept and Decline the same styling', () => {
    setup()
    expect(button('Accept').className).toBe(button('Decline').className)
  })

  it('stores and sends nothing while the visitor has not chosen', async () => {
    const user = setup()
    await user.click(button('Start quiz'))
    await answerAll(user)
    expect(screen.getByRole('heading', { name: 'You scored 15 out of 15' })).toBeInTheDocument()
    expect(notice()).toBeInTheDocument()
    expect(localStorage).toHaveLength(0)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('stores only the choice after declining, and the whole quiz still works', async () => {
    const user = setup()
    await user.click(button('Decline'))
    expect(notice()).not.toBeInTheDocument()
    await user.click(button('Start quiz'))
    await answerAll(user)
    expect(screen.getByRole('heading', { name: 'You scored 15 out of 15' })).toBeInTheDocument()
    expect(Object.entries(localStorage)).toEqual([['sqlquiz.consent', 'declined']])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not ask again once a choice is saved', () => {
    setConsent('accepted')
    setup()
    expect(notice()).not.toBeInTheDocument()
  })

  it('withdraws from the footer, deleting ids and queued events but nothing else', async () => {
    setConsent('accepted')
    localStorage.setItem(`${TRACKING_KEY_PREFIX}visitor_id`, 'v')
    localStorage.setItem(`${TRACKING_KEY_PREFIX}queue`, '[]')
    localStorage.setItem('another-app', 'keep')
    const user = setup()

    await user.click(button('Change tracking choice'))
    expect(screen.getByRole('heading', { name: /Can I record/ })).toHaveFocus()
    expect(within(notice() as HTMLElement).getByText('Accepted')).toBeInTheDocument()
    await user.click(button('Decline'))

    expect(notice()).not.toBeInTheDocument()
    expect(button('Change tracking choice')).toHaveFocus()
    expect(Object.entries(localStorage).sort()).toEqual([
      ['another-app', 'keep'],
      ['sqlquiz.consent', 'declined'],
    ])
  })

  it('follows a choice made in another tab', () => {
    setup()
    act(() => {
      localStorage.setItem('sqlquiz.consent', 'declined')
      window.dispatchEvent(new StorageEvent('storage', { key: 'sqlquiz.consent' }))
    })
    expect(notice()).not.toBeInTheDocument()
  })
})

describe('information given before and after the choice', () => {
  it('tells people who, why and how to change their mind before they accept', () => {
    setup()
    expect(notice()).toHaveTextContent(/Gabriel Rosa.*too hard or unclear.*change your mind at any time.*under 16/)
  })

  it('has a privacy page covering each item in GDPR Article 13 that applies', async () => {
    const user = setup()
    await user.click(screen.getByRole('link', { name: 'Privacy' }))
    for (const name of [
      'Who is responsible',
      'What is collected if you accept',
      'Why it is collected, and the legal basis',
      'Who else handles data',
      'Where it is stored',
      'How long it is kept',
      'Changing your mind',
      'Your rights',
    ]) {
      expect(await screen.findByRole('heading', { name })).toBeVisible()
    }
    const page = screen.getByRole('article')
    for (const text of ['standard contractual clauses', 'automated decisions', 'You don\'t have to give it']) {
      expect(page).toHaveTextContent(text)
    }
    expect(screen.getByRole('link', { name: /list of authorities/ })).toHaveAttribute('target', '_blank')
  })
})

describe('consent storage', () => {
  it('treats an unknown stored value as no choice', () => {
    localStorage.setItem('sqlquiz.consent', 'maybe')
    expect(getConsent()).toBeNull()
  })

  it('honours a withdrawal even when the browser refuses to save it', () => {
    setConsent('accepted')
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'QuotaExceededError')
    })
    setConsent('declined')
    expect(getConsent()).toBe('declined')
    setItem.mockRestore()
    setConsent('declined')
  })
})

describe('privacy page', () => {
  it('opens mid-quiz without losing the question or selected option', async () => {
    const user = setup()
    await user.click(button('Start quiz'))
    const { id } = questionOnScreen()
    await user.click(radio('c'))

    await user.click(screen.getByRole('link', { name: 'Privacy' }))
    expect(await screen.findByRole('heading', { name: 'Privacy' })).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Check answer' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Back to the quiz' }))
    expect(await screen.findByRole('button', { name: 'Check answer' })).toBeEnabled()
    expect(screen.getByRole('main')).toHaveFocus()
    expect(questionOnScreen().id).toBe(id)
    expect(radio('c')).toBeChecked()
  })
})
