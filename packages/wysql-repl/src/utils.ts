import { type WySQLInterface } from '@tdrz/wysql'
import type { Results, Response, Schema } from './types'

export async function runQuery(
  query: string,
  db: WySQLInterface,
): Promise<Response> {
  const start = performance.now()
  try {
    const result = await db.exec(query, {
      rowMode: 'array',
    })
    const elapsed = performance.now() - start
    return {
      query,
      results: result as Results[],
      time: elapsed,
    }
  } catch (err) {
    return {
      query,
      error: (err as Error).message,
      time: performance.now() - start,
    }
  }
}

export async function getSchema(db: WySQLInterface): Promise<Schema> {
  const [columns, current] = await db.exec(
    `
    SELECT
      table_schema AS db,
      table_name AS tbl,
      JSON_ARRAYAGG(column_name) AS cols
    FROM
      information_schema.columns
    GROUP BY
      table_schema, table_name
    ORDER BY
      table_schema, table_name;
    SELECT DATABASE() AS db;
  `,
    { rowMode: 'array' },
  )
  const tables: Record<string, string[]> = {}
  for (const [schema, table, cols] of columns.rows as unknown[][]) {
    tables[`${schema}.${table}`] = cols as string[]
  }
  const defaultSchema = (current.rows as unknown[][])[0]?.[0]
  return {
    tables,
    defaultSchema:
      typeof defaultSchema === 'string' ? defaultSchema : undefined,
  }
}
