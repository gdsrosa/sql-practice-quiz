// Copies every event from Supabase into a new Parquet file, then deletes exports
// that hold events older than the privacy page allows. Run with `npm run data:export`.
import { rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { firstValue, listEventFiles, RAW_FOLDER, sqlText, withDuckDb } from './eventFiles.ts'

const TOO_OLD = `received_at < now() - INTERVAL 1 YEAR`

export interface ExportResult {
  file: string
  events: number
  deleted: string[]
  unreadable: string[]
}

/** Connection details come from the PG* environment variables. Nothing is deleted unless the export succeeds. */
export async function exportEvents(folder: string, now: Date): Promise<ExportResult> {
  // UTC date and time, such as events_2027-01-31_100000.parquet, so an export never replaces another.
  const stamp = now.toISOString().slice(0, 19).replace('T', '_').replaceAll(':', '')
  const file = join(folder, `events_${stamp}.parquet`)
  const partial = `${file}.partial`

  return withDuckDb(async (connection) => {
    try {
      await connection.run('INSTALL postgres; LOAD postgres;')
      await connection.run(`ATTACH '' AS quiz (TYPE postgres, READ_ONLY)`)
      const copied = await firstValue(
        connection,
        `COPY (FROM quiz.public.events WHERE NOT (${TOO_OLD}) ORDER BY occurred_at) TO ${sqlText(partial)} (FORMAT parquet)`,
      )
      const readable = await firstValue(connection, `SELECT count(event_id) FROM read_parquet(${sqlText(partial)})`)
      if (copied !== readable) throw new Error(`Exported ${copied} events but could read back only ${readable}`)
      await rename(partial, file)

      const deleted: string[] = []
      const unreadable: string[] = []
      for (const older of (await listEventFiles(folder)).filter((name) => name !== file)) {
        let expired: unknown
        try {
          expired = await firstValue(connection, `SELECT count(*) FROM read_parquet(${sqlText(older)}) WHERE ${TOO_OLD}`)
        } catch {
          unreadable.push(older)
          continue
        }
        if (Number(expired) > 0) {
          await rm(older)
          deleted.push(older)
        }
      }
      return { file, events: Number(readable), deleted, unreadable }
    } finally {
      await rm(partial, { force: true })
    }
  })
}

if (import.meta.main) {
  try {
    if (!process.env.PGHOST || !process.env.PGPASSWORD) throw new Error('Fill in data/.env first. See data/README.md.')
    const result = await exportEvents(RAW_FOLDER, new Date())
    console.log(`${new Date().toISOString()} Exported ${result.events} events to ${result.file}`)
    for (const file of result.deleted) console.log(`Deleted ${file}: it held events over 1 year old`)
    for (const file of result.unreadable) console.warn(`Could not read ${file}, so it was kept. Check it yourself.`)
  } catch (error) {
    console.error(`${new Date().toISOString()} Export failed:`, error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}
