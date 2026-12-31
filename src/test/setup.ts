import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom has no layout, so it does not implement scrolling.
if (typeof window !== 'undefined') window.scrollTo = () => {}

afterEach(() => {
  cleanup()
  // Some test files run in Node, without a window.
  if (typeof window === 'undefined') return
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})
