import { type Results as BaseResults } from '@tdrz/wysql'

export type Results = BaseResults<unknown[]>

export interface Response {
  query: string
  text?: string
  error?: string
  results?: Results[]
  time: number
}

/** Tables and their columns, for autocompletion. */
export interface Schema {
  /** 'database.table' -> column names */
  tables: Record<string, string[]>
  /** The selected database, whose tables complete without a prefix. */
  defaultSchema?: string
}
