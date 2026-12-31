export type ShareMethod = 'web_share' | 'clipboard'
export type ShareResult = { status: 'shared'; method: ShareMethod } | { status: 'cancelled' } | { status: 'failed' }

export async function shareScore(score: number, total: number): Promise<ShareResult> {
  const text = `I scored ${score} out of ${total} on the SQL Practice Quiz.`
  // Leave out the query string and hash so campaign and test flags are not passed on.
  const url = window.location.origin + window.location.pathname

  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: 'SQL Practice Quiz', text, url })
      return { status: 'shared', method: 'web_share' }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return { status: 'cancelled' }
      // Otherwise fall back to the clipboard.
    }
  }

  try {
    await navigator.clipboard.writeText(`${text} ${url}`)
    return { status: 'shared', method: 'clipboard' }
  } catch {
    return { status: 'failed' }
  }
}
