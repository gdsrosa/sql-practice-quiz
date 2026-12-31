// @vitest-environment node
import { DuckDBInstance } from '@duckdb/node-api'
import { describe, expect, it } from 'vitest'
import { QUESTIONS } from './questions.ts'
import { DIFFICULTIES, TOPICS, type OutputQuestion } from './types.ts'

const outputQuestions = QUESTIONS.filter((question): question is OutputQuestion => question.kind === 'output')

async function runInDuckDb(question: OutputQuestion): Promise<string> {
  const instance = await DuckDBInstance.create(':memory:')
  const connection = await instance.connect()
  try {
    await connection.run(question.setupSql)
    const reader = await connection.runAndReadAll(question.sql)
    return reader
      .getRows()
      .map((row) => row.map((cell) => (cell === null ? 'NULL' : String(cell))).join(', '))
      .join('\n')
  } finally {
    connection.closeSync()
    instance.closeSync()
  }
}

describe('question data', () => {
  it('has 15 questions, with one per topic and difficulty', () => {
    expect(QUESTIONS).toHaveLength(15)
    const pairs = QUESTIONS.map((question) => `${question.topic}/${question.difficulty}`).sort()
    expect(pairs).toEqual(TOPICS.flatMap((topic) => DIFFICULTIES.map((level) => `${topic}/${level}`)).sort())
  })

  it('has unique question ids', () => {
    expect(new Set(QUESTIONS.map((question) => question.id)).size).toBe(15)
  })

  it.each(QUESTIONS)('$id has four different options', (question) => {
    expect(question.options.map((option) => option.id)).toEqual(['a', 'b', 'c', 'd'])
    expect(new Set(question.options.map((option) => option.text)).size).toBe(4)
  })
})

describe('query output matches the correct option in DuckDB', () => {
  it.each(outputQuestions)('$id', async (question) => {
    const result = await runInDuckDb(question)
    const matching = question.options.filter((option) => option.text === result).map((option) => option.id)
    expect(matching).toEqual([question.correctOptionId])
  })
})
