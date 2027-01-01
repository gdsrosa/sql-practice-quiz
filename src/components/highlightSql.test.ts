import { describe, expect, it } from 'vitest'
import { QUESTIONS } from '../quiz/questions.ts'
import { highlightSql } from './highlightSql.ts'

const snippets = QUESTIONS.flatMap((question) => [
  ...(question.kind === 'output' ? [question.setupSql] : []),
  ...(question.sql === undefined ? [] : [question.sql]),
])

describe('highlightSql', () => {
  it('recognises each kind of part', () => {
    expect(highlightSql("SELECT COUNT(*) AS n FROM t WHERE day = 'it''s 5' OR x < 10 -- IN 3")).toEqual([
      { kind: 'keyword', text: 'SELECT' },
      { kind: 'plain', text: ' ' },
      { kind: 'function', text: 'COUNT' },
      { kind: 'plain', text: '(*) ' },
      { kind: 'keyword', text: 'AS' },
      { kind: 'plain', text: ' n ' },
      { kind: 'keyword', text: 'FROM' },
      { kind: 'plain', text: ' t ' },
      { kind: 'keyword', text: 'WHERE' },
      { kind: 'plain', text: ' day = ' },
      { kind: 'string', text: "'it''s 5'" },
      { kind: 'plain', text: ' OR x < ' },
      { kind: 'number', text: '10' },
      { kind: 'plain', text: ' ' },
      { kind: 'comment', text: '-- IN 3' },
    ])
  })

  it.each(snippets)('keeps the text and misses no keyword in: %s', (sql) => {
    const tokens = highlightSql(sql)
    expect(tokens.map((token) => token.text).join('')).toBe(sql)
    const missed = tokens.filter((token) => token.kind === 'plain').flatMap((token) => token.text.match(/\b[A-Z]{2,}\b/g) ?? [])
    expect(missed).toEqual([])
  })
})
