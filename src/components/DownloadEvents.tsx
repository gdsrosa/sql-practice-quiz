import { getStoredEvents } from '../tracking/outbox.ts'

/** Development only: saves the events recorded in this browser, one JSON object per line. */
export function DownloadEvents() {
  function download() {
    const lines = getStoredEvents().map((event) => JSON.stringify(event) + '\n')
    const url = URL.createObjectURL(new Blob(lines, { type: 'application/x-ndjson' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `events-${new Date().toISOString().replace(/[:.]/g, '-')}.jsonl`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <button type="button" className="link" onClick={download}>
      Download events as JSONL
    </button>
  )
}
