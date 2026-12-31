import { describe, expect, it, vi } from 'vitest'
import { cleanUtmSource, getPageContext, getReferrerDomain } from './pageContext.ts'

it.each([
  ['https://www.google.com/search?q=private', 'www.google.com'],
  ['https://quiz.example/other', null],
  ['android-app://com.example.app', null],
  ['', null],
])('keeps only the domain of referrer "%s"', (referrer, expected) => {
  expect(getReferrerDomain(referrer, 'quiz.example')).toBe(expected)
})

it.each([
  ['LinkedIn', 'linkedin'],
  ['news_letter-1.2', 'news_letter-1.2'],
  ['me@example.com', null],
  ['some free text', null],
  ['x'.repeat(51), null],
  ['', null],
  [null, null],
])('cleans utm_source "%s"', (value, expected) => {
  expect(cleanUtmSource(value)).toBe(expected)
})

describe('getPageContext', () => {
  it.each([
    ['?test=1', true],
    ['?test=0', false],
    ['', false],
  ])('outside development, "%s" gives is_test %s', (search, expected) => {
    vi.stubEnv('DEV', false)
    window.history.replaceState(null, '', `/${search}`)
    expect(getPageContext().is_test).toBe(expected)
  })

  it.each([
    [390, 844, 'mobile'],
    [844, 390, 'mobile'],
    [820, 1180, 'tablet'],
  ])('calls a %s x %s touch screen a %s', (width, height, expected) => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    vi.stubGlobal('screen', { width, height })
    expect(getPageContext().device_type).toBe(expected)
  })
})
