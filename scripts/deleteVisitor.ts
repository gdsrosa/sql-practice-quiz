// Deletes one visitor's events from Supabase and from the export files, after asking.
// Run with `npm run data:delete-visitor -- <visitor-id>`. Uses your Supabase CLI sign-in.
import { execFile } from 'node:child_process'
import { rename, rm } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { promisify } from 'node:util'
import { firstValue, listEventFiles, RAW_FOLDER, sqlText, withDuckDb } from './eventFiles.ts'

const PROJECT = join(import.meta.dirname, '..')
const run = promisify(execFile)

export type Query = (sql: string, options: { write: boolean }) => Promise<Record<string, unknown>[]>

/** Runs SQL through the Supabase CLI on the linked project. */
const queryHosted: Query = async (sql, { write }) => {
  const cli = join(PROJECT, 'node_modules', '.bin', 'supabase')
  const access = write ? '--yes' : '--read-only'
  const { stdout } = await run(cli, ['db', 'query', '--remote', access, '-o', 'json', sql], { cwd: PROJECT })
  const { rows } = JSON.parse(stdout.slice(stdout.indexOf('{'))) as { rows?: Record<string, unknown>[] }
  if (!rows) throw new Error('Unexpected reply from the Supabase CLI')
  return rows
}

export function parseVisitorId(value: string | undefined): string {
  const id = value?.trim().toLowerCase() ?? ''
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) {
    throw new Error('Give one full visitor ID, such as 123e4567-e89b-42d3-a456-426614174000.')
  }
  return id
}

export interface VisitorData {
  inDatabase: number
  files: { file: string; events: number }[]
}

export async function findVisitor(id: string, query: Query, folder: string): Promise<VisitorData> {
  const [row] = await query(`select count(*)::int as n from public.events where visitor_id = '${id}'`, { write: false })
  const files = await withDuckDb(async (connection) => {
    const found: VisitorData['files'] = []
    for (const file of await listEventFiles(folder)) {
      const events = Number(
        await firstValue(connection, `SELECT count(*) FROM read_parquet(${sqlText(file)}) WHERE visitor_id = '${id}'`),
      )
      if (events > 0) found.push({ file, events })
    }
    return found
  })
  return { inDatabase: Number(row?.n), files }
}

/** Safe to run again if it stops partway through. */
export async function deleteVisitor(id: string, query: Query, folder: string): Promise<void> {
  await query(`delete from public.events where visitor_id = '${id}' returning event_id`, { write: true })
  const { files } = await findVisitor(id, query, folder)
  await withDuckDb(async (connection) => {
    for (const { file, events } of files) {
      const partial = `${file}.partial`
      try {
        const before = Number(await firstValue(connection, `SELECT count(*) FROM read_parquet(${sqlText(file)})`))
        await connection.run(
          `COPY (FROM read_parquet(${sqlText(file)}) WHERE visitor_id <> '${id}') TO ${sqlText(partial)} (FORMAT parquet)`,
        )
        const after = Number(await firstValue(connection, `SELECT count(event_id) FROM read_parquet(${sqlText(partial)})`))
        if (after !== before - events) throw new Error(`Unexpected event count while rewriting ${file}`)
        await rename(partial, file)
      } finally {
        await rm(partial, { force: true })
      }
    }
  })
  const left = await findVisitor(id, query, folder)
  if (left.inDatabase !== 0 || left.files.length > 0) throw new Error('Some events are still there. Run this again.')
}

if (import.meta.main) {
  try {
    const id = parseVisitorId(process.argv[2])
    if (process.argv.length > 3) throw new Error('Give only one visitor ID at a time.')
    const found = await findVisitor(id, queryHosted, RAW_FOLDER)
    console.log(`Supabase: ${found.inDatabase} events`)
    for (const { file, events } of found.files) console.log(`${basename(file)}: ${events} events`)

    if (found.inDatabase === 0 && found.files.length === 0) {
      console.log('Nothing to delete.')
    } else if (!process.stdin.isTTY) {
      throw new Error('Run this in a terminal, because it asks you to confirm.')
    } else {
      const prompt = createInterface({ input: process.stdin, output: process.stdout })
      const reply = await prompt.question('Permanently delete all of these? Type "delete" to confirm: ')
      prompt.close()
      if (reply.trim() === 'delete') {
        await deleteVisitor(id, queryHosted, RAW_FOLDER)
        console.log('Deleted. Rebuild any DuckDB database in data/analysis made from these files.')
      } else {
        console.log('Nothing was deleted.')
      }
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}
