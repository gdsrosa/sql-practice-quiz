export const TOPICS = ['joins', 'group_by_having', 'null_handling', 'ctes', 'window_functions'] as const
export type Topic = (typeof TOPICS)[number]

export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const
export type Difficulty = (typeof DIFFICULTIES)[number]

export const TOPIC_LABELS: Record<Topic, string> = {
  joins: 'Joins',
  group_by_having: 'GROUP BY and HAVING',
  null_handling: 'NULL handling',
  ctes: 'CTEs',
  window_functions: 'Window functions',
}

export type OptionId = 'a' | 'b' | 'c' | 'd'

export interface Option {
  id: OptionId
  text: string
}

interface BaseQuestion {
  /** Stable: stored with events, so never rename or reuse it. */
  id: string
  topic: Topic
  difficulty: Difficulty
  prompt: string
  options: readonly [Option, Option, Option, Option]
  correctOptionId: OptionId
  hint: string
  explanation: string
}

export interface ConceptQuestion extends BaseQuestion {
  kind: 'concept'
  sql?: string
}

/**
 * Asks what a query returns. Option text is the result itself: cells joined
 * by ", " and rows by a newline. A test runs the query in DuckDB and compares.
 */
export interface OutputQuestion extends BaseQuestion {
  kind: 'output'
  setupSql: string
  sql: string
}

export type Question = ConceptQuestion | OutputQuestion
