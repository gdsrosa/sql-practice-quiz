// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const css = readFileSync(new URL('./index.css', import.meta.url), 'utf8')

function luminance(token: string): number {
  const hex = new RegExp(`--${token}: #([0-9a-f]{6});`).exec(css)?.[1]
  if (!hex) throw new Error(`Missing colour --${token}`)
  const [r, g, b] = [0, 2, 4].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(first: string, second: string): number {
  const [low, high] = [luminance(first), luminance(second)].sort((a, b) => a - b) as [number, number]
  return (high + 0.05) / (low + 0.05)
}

it.each([
  ['text', 'bg'],
  ['text', 'surface'],
  ['text', 'code-bg'],
  ['text', 'good-bg'],
  ['text', 'bad-bg'],
  ['muted', 'bg'],
  ['muted', 'code-bg'],
  ['accent', 'code-bg'],
  ['sql-function', 'code-bg'],
  ['sql-number', 'code-bg'],
  ['good', 'code-bg'],
  ['accent', 'bg'],
  ['accent', 'surface'],
  ['on-accent', 'accent'],
  ['good', 'good-bg'],
  ['bad', 'bad-bg'],
])('%s text on %s meets WCAG AA', (text, background) => {
  expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5)
})

it.each([
  ['border', 'bg'],
  ['border', 'surface'],
])('%s against %s meets the 3:1 minimum for controls', (border, background) => {
  expect(contrast(border, background)).toBeGreaterThanOrEqual(3)
})
