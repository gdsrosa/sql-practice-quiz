export type TokenKind = 'keyword' | 'function' | 'string' | 'number' | 'comment' | 'plain'

export interface Token {
  kind: TokenKind
  text: string
}

// Only what the questions use. Keywords are written in capitals there, so columns such as "day" stay plain.
const KEYWORDS = new Set(
  `ALL AND AS BY CREATE DESC FROM GROUP HAVING IN INSERT INTEGER INTO JOIN LEFT NOT NULL ON ORDER OVER PARTITION
  RECURSIVE SELECT TABLE TEXT UNION VALUES WHERE WITH`.split(/\s+/),
)

const PATTERN = /(?<comment>--[^\n]*)|(?<string>'(?:[^']|'')*')|(?<number>\b\d+(?:\.\d+)?\b)|(?<word>\b[A-Za-z_]\w*\b)/g

/** Splits SQL into coloured parts. Joining the parts always gives back the original text. */
export function highlightSql(sql: string): Token[] {
  const tokens: Token[] = []
  const add = (kind: TokenKind, text: string) => {
    const last = tokens.at(-1)
    if (kind === 'plain' && last?.kind === 'plain') last.text += text
    else if (text) tokens.push({ kind, text })
  }

  let end = 0
  for (const match of sql.matchAll(PATTERN)) {
    const text = match[0]
    add('plain', sql.slice(end, match.index))
    end = match.index + text.length
    if (match.groups?.comment) add('comment', text)
    else if (match.groups?.string) add('string', text)
    else if (match.groups?.number) add('number', text)
    else if (KEYWORDS.has(text)) add('keyword', text)
    else if (/^[A-Z_]+$/.test(text) && sql[end] === '(') add('function', text)
    else add('plain', text)
  }
  add('plain', sql.slice(end))
  return tokens
}
