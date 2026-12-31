// @vitest-environment node
// Runs the migration in Supabase's own Postgres image, with the same API layer (PostgREST) in front.
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { DuckDBInstance } from '@duckdb/node-api'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { EventRecord } from '../../src/tracking/events.ts'
import { sendEvents } from '../../src/tracking/supabase.ts'

const POSTGRES_IMAGE = 'supabase/postgres:17.12.0.013'
const POSTGREST_IMAGE = 'postgrest/postgrest:v14.18'
const PASSWORD = 'local-test-only'
const MIGRATIONS = new URL('../migrations/', import.meta.url)

const run = promisify(execFile)
const name = `sql-quiz-test-${randomUUID().slice(0, 8)}`
const db = `${name}-db`
const api = `${name}-api`
let apiUrl = ''
let dbPort = ''

const docker = async (...args: string[]) => (await run('docker', args)).stdout.trim()

async function sql(query: string, user = 'postgres'): Promise<string> {
  return docker(
    'exec', '-e', `PGPASSWORD=${PASSWORD}`, db,
    'psql', '-h', '127.0.0.1', '-U', user, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt', '-c', query,
  )
}

async function waitFor(check: () => Promise<unknown>, what: string): Promise<void> {
  const deadline = Date.now() + 60_000
  for (;;) {
    try {
      if (await check()) return
    } catch {
      // Not ready yet.
    }
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}`)
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
}

const hostPort = async (container: string, port: number) =>
  (await docker('port', container, String(port))).split('\n')[0]?.split(':').at(-1) ?? ''

beforeAll(async () => {
  await docker('network', 'create', name)
  await docker(
    'run', '-d', '--name', db, '--network', name, '-p', '127.0.0.1::5432',
    '-e', `POSTGRES_PASSWORD=${PASSWORD}`, POSTGRES_IMAGE,
  )
  // Postgres restarts once during setup and only then listens on TCP.
  await waitFor(() => sql('select 1'), 'Postgres')

  for (const file of (await readdir(MIGRATIONS)).sort()) await sql(await readFile(new URL(file, MIGRATIONS), 'utf8'))
  await sql(`alter role analyst with password '${PASSWORD}'`)
  await sql(`alter role authenticator with password '${PASSWORD}'`, 'supabase_admin')

  await docker(
    'run', '-d', '--name', api, '--network', name, '-p', '127.0.0.1::3000',
    '-e', `PGRST_DB_URI=postgres://authenticator:${PASSWORD}@${db}:5432/postgres`,
    '-e', 'PGRST_DB_SCHEMAS=public', '-e', 'PGRST_DB_ANON_ROLE=anon', POSTGREST_IMAGE,
  )
  dbPort = await hostPort(db, 5432)
  apiUrl = `http://127.0.0.1:${await hostPort(api, 3000)}`
  await waitFor(async () => (await fetch(apiUrl)).ok, 'PostgREST')
}, 120_000)

afterAll(async () => {
  await run('docker', ['rm', '-f', '-v', api, db]).catch(() => {})
  await run('docker', ['network', 'rm', name]).catch(() => {})
}, 30_000)

beforeEach(() => sql('truncate public.events'))

const base = () => ({
  event_id: randomUUID(),
  schema_version: 1,
  occurred_at: '2030-01-01T12:00:00.123Z',
  visitor_id: randomUUID(),
  session_id: randomUUID(),
  attempt_id: randomUUID(),
  app_version: '0.1.0',
  device_type: 'mobile' as const,
  referrer_domain: 'www.example.com',
  utm_source: 'linkedin',
  is_test: true,
})

const hint = (): EventRecord => ({
  ...base(),
  event_name: 'hint_used',
  properties: { question_id: 'joins_inner_row_count', position: 1 },
})

const oneOfEach = (): EventRecord[] => [
  { ...base(), event_name: 'quiz_started', properties: { question_count: 15, is_retry: false } },
  {
    ...base(),
    event_name: 'question_viewed',
    properties: { question_id: 'cte_purpose', position: 1, topic: 'ctes', difficulty: 'easy' },
  },
  hint(),
  {
    ...base(),
    event_name: 'question_answered',
    properties: {
      question_id: 'cte_purpose',
      position: 1,
      topic: 'ctes',
      difficulty: 'easy',
      selected_option_id: 'c',
      is_correct: true,
      time_to_answer_ms: 1234,
      used_hint: true,
    },
  },
  {
    ...base(),
    event_name: 'quiz_completed',
    properties: { score: 15, question_count: 15, duration_ms: 60_000 },
  },
  // Every nullable field left empty.
  {
    ...base(),
    attempt_id: null,
    referrer_domain: null,
    utm_source: null,
    event_name: 'quiz_shared',
    properties: { method: 'clipboard', score: 15 },
  },
]

const send = (events: unknown[]) =>
  sendEvents({ url: apiProxyUrl(), publishableKey: 'unused-locally' }, events as EventRecord[])
const count = async () => Number(await sql('select count(*) from public.events'))

/** Supabase serves PostgREST under /rest/v1, so the app adds that prefix. Strip it here. */
function apiProxyUrl(): string {
  return `${apiUrl}/strip-prefix`
}

const realFetch = globalThis.fetch
beforeAll(() => {
  globalThis.fetch = (input, init) =>
    realFetch(typeof input === 'string' ? input.replace('/strip-prefix/rest/v1', '') : input, init)
})
afterAll(() => {
  globalThis.fetch = realFetch
})

describe("inserting through the API with the app's own code", () => {
  it('saves every type of event, and the server sets received_at', async () => {
    const events = oneOfEach()
    expect(await send(events)).toBe('saved')
    const rows = JSON.parse(await sql('select json_agg(e) from public.events e')) as Record<string, unknown>[]
    expect(rows).toHaveLength(6)
    for (const event of events) {
      const { received_at, occurred_at, ...row } = rows.find((candidate) => candidate.event_id === event.event_id) ?? {}
      const { occurred_at: sentAt, ...sent } = event
      expect(row).toEqual(sent)
      expect(Date.parse(occurred_at as string)).toBe(Date.parse(sentAt))
      expect(Math.abs(Date.now() - Date.parse(received_at as string))).toBeLessThan(60_000)
    }
  })

  it('reports a resent batch as a duplicate and stores it once', async () => {
    const batch = [hint(), hint()]
    expect(await send(batch)).toBe('saved')
    expect(await send(batch)).toBe('duplicate')
    expect(await count()).toBe(2)
  })

  it.each([
    ['an unknown event name', { event_name: 'quiz_abandoned' }],
    ['properties over 2 KB', { properties: { text: 'x'.repeat(2048) } }],
    ['properties that are not an object', { properties: [1] }],
    ['a free-text utm_source', { utm_source: 'me@example.com' }],
    ['an unknown device type', { device_type: 'watch' }],
    ['a missing visitor_id', { visitor_id: null }],
    ['a received_at set by the browser', { received_at: '2000-01-01T00:00:00Z' }],
  ])('rejects %s, and saves nothing from that batch', async (_name, change) => {
    expect(await send([{ ...hint(), ...change }, { ...hint(), ...('received_at' in change ? change : {}) }])).toBe(
      'rejected',
    )
    expect(await count()).toBe(0)
  })
})

describe('the public role', () => {
  it('cannot read, change or delete events through the API', async () => {
    await send([hint()])
    const url = `${apiUrl}/events?schema_version=eq.1`
    const headers = { 'Content-Type': 'application/json' }
    const responses = await Promise.all([
      fetch(url),
      fetch(url, { method: 'PATCH', headers, body: '{"is_test":false}' }),
      fetch(url, { method: 'DELETE' }),
      fetch(`${apiUrl}/events`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'return=representation' },
        body: JSON.stringify([hint()]),
      }),
    ])
    expect(responses.map((response) => response.status)).toEqual([401, 401, 401, 401])
    expect(await sql('select is_test from public.events')).toBe('t')
  })

  it('is the only API role with any access, and can only insert', async () => {
    const privileges = await sql(`
      select r.rolname || ':' || p.privilege
      from pg_roles r
      cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) as p(privilege)
      where r.rolname in ('anon', 'authenticated', 'service_role')
        and case when p.privilege in ('DELETE','TRUNCATE','TRIGGER')
          then has_table_privilege(r.rolname, 'public.events', p.privilege)
          else has_any_column_privilege(r.rolname, 'public.events', p.privilege) end`)
    expect(privileges).toBe('anon:INSERT')
    expect(await sql(`select relrowsecurity from pg_class where oid = 'public.events'::regclass`)).toBe('t')
  })
})

describe('the analyst role', () => {
  it('can export events to Parquet with DuckDB', async () => {
    const events = oneOfEach()
    await send(events)
    const folder = await mkdtemp(join(tmpdir(), 'sql-quiz-'))
    const instance = await DuckDBInstance.create(':memory:')
    const connection = await instance.connect()
    try {
      const file = join(folder, 'events.parquet')
      await connection.run('INSTALL postgres; LOAD postgres;')
      // Connection details come from the environment, as in data/README.md.
      Object.assign(process.env, {
        PGHOST: '127.0.0.1',
        PGPORT: dbPort,
        PGDATABASE: 'postgres',
        PGUSER: 'analyst',
        PGPASSWORD: PASSWORD,
      })
      await connection.run(`ATTACH '' AS quiz (TYPE postgres, READ_ONLY)`)
      await connection.run(`COPY (FROM quiz.public.events ORDER BY occurred_at) TO '${file}'`)
      const reader = await connection.runAndReadAll(
        `SELECT count(*)::INTEGER, max(properties->>'time_to_answer_ms') FROM '${file}'`,
      )
      expect(reader.getRows()).toEqual([[6, '1234']])
    } finally {
      connection.closeSync()
      instance.closeSync()
      await rm(folder, { recursive: true })
    }
  }, 60_000)

  it('cannot change events, even with read-only mode turned off', async () => {
    await send([hint()])
    for (const statement of ['delete from public.events', 'update public.events set is_test = false']) {
      await expect(sql(`set transaction read write; ${statement}`, 'analyst')).rejects.toThrow(
        'permission denied',
      )
    }
  })
})

describe('the daily deletion job', () => {
  it('is scheduled, and deletes only events older than a year', async () => {
    const [schedule, active, user, command] = (
      await sql(`select schedule, active, username, command from cron.job where jobname = 'delete-events-after-1-year'`)
    ).split('|') as [string, string, string, string]
    expect([schedule, active, user]).toEqual(['15 3 * * *', 't', 'postgres'])

    await send([hint(), hint()])
    await sql(`update public.events set received_at = now() - interval '1 year 1 hour'
      where event_id = (select event_id from public.events limit 1)`)
    await sql(`update public.events set received_at = now() - interval '364 days' where received_at > now() - interval '1 day'`)
    // Let pg_cron itself run the exact command, on a one-off fast schedule.
    await sql(`select cron.schedule('test-run', '1 second', $job$${command}$job$)`)
    await waitFor(async () => (await count()) === 1, 'the job to delete the old event')
    await sql(`select cron.unschedule('test-run')`)
    expect(await sql(`select received_at > now() - interval '1 year' from public.events`)).toBe('t')
  }, 90_000)
})
