import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { DuckDBInstance, type DuckDBConnection } from '@duckdb/node-api'

export const RAW_FOLDER = join(import.meta.dirname, '..', 'data', 'raw')

/** Export files only, oldest first. Anything else in the folder is never touched. */
export async function listEventFiles(folder: string): Promise<string[]> {
  return (await readdir(folder))
    .filter((name) => /^events_[\d_-]+\.parquet$/.test(name))
    .sort()
    .map((name) => join(folder, name))
}

export const sqlText = (value: string) => `'${value.replaceAll("'", "''")}'`

export async function withDuckDb<T>(work: (connection: DuckDBConnection) => Promise<T>): Promise<T> {
  const instance = await DuckDBInstance.create(':memory:')
  const connection = await instance.connect()
  try {
    return await work(connection)
  } finally {
    connection.closeSync()
    instance.closeSync()
  }
}

export async function firstValue(connection: DuckDBConnection, sql: string): Promise<unknown> {
  return (await connection.runAndReadAll(sql)).getRows()[0]?.[0]
}
