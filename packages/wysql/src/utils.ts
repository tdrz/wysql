import { bytesToHex } from './types.js'

/** Runs async functions one after another. */
export class Mutex {
  #tail: Promise<unknown> = Promise.resolve()

  runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    const result = this.#tail.then(fn)
    this.#tail = result.then(
      () => undefined,
      () => undefined,
    )
    return result
  }
}

const ESCAPES: Record<string, string> = {
  '\0': '\\0',
  '\b': '\\b',
  '\t': '\\t',
  '\n': '\\n',
  '\r': '\\r',
  '\x1a': '\\Z',
  '"': '\\"',
  "'": "\\'",
  '\\': '\\\\',
}

// eslint-disable-next-line no-control-regex
const ESCAPED_CHARS = /[\0\b\t\n\r\x1a"'\\]/g

function pad(n: number, width = 2) {
  return String(n).padStart(width, '0')
}

/** Quotes an identifier (database, table or column name). */
export function escapeId(name: string): string {
  return '`' + String(name).replace(/`/g, '``') + '`'
}

/**
 * Converts a JavaScript value into an SQL literal.
 * Dates are written in UTC, the time zone the wasm server runs in.
 */
export function escape(value: unknown): string {
  if (value === null || value === undefined) return 'NULL'
  switch (typeof value) {
    case 'number':
      if (!Number.isFinite(value)) {
        throw new Error(`Cannot use ${value} as a query parameter`)
      }
      return String(value)
    case 'bigint':
      return value.toString()
    case 'boolean':
      return value ? 'true' : 'false'
    case 'string':
      return "'" + value.replace(ESCAPED_CHARS, (c) => ESCAPES[c]) + "'"
  }
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return 'NULL'
    return (
      `'${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-` +
      `${pad(value.getUTCDate())} ${pad(value.getUTCHours())}:` +
      `${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())}.` +
      `${pad(value.getUTCMilliseconds(), 3)}'`
    )
  }
  if (value instanceof Uint8Array) return `X'${bytesToHex(value)}'`
  if (value instanceof ArrayBuffer) {
    return `X'${bytesToHex(new Uint8Array(value))}'`
  }
  if (Array.isArray(value)) {
    // For `IN (?)`; nested arrays become row constructors.
    return value
      .map((v) => (Array.isArray(v) ? `(${escape(v)})` : escape(v)))
      .join(', ')
  }
  // Plain objects are sent as JSON documents.
  return escape(JSON.stringify(value))
}

/**
 * Replaces each `?` placeholder in `query` with the escaped parameter.
 * Placeholders inside string literals, quoted identifiers and comments are
 * left alone. The server's default sql_mode is assumed (backslash escapes).
 */
export function formatQuery(query: string, params?: unknown[] | null): string {
  if (!params || params.length === 0) return query
  let out = ''
  let next = 0
  let i = 0
  const n = query.length
  while (i < n) {
    const c = query[i]
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1
      while (j < n) {
        if (query[j] === '\\' && c !== '`') j += 2
        else if (query[j] === c) {
          if (query[j + 1] === c) j += 2
          else break
        } else j++
      }
      out += query.slice(i, j + 1)
      i = j + 1
    } else if (
      c === '#' ||
      (c === '-' && query[i + 1] === '-' && /\s/.test(query[i + 2] ?? ' '))
    ) {
      let j = query.indexOf('\n', i)
      if (j === -1) j = n
      out += query.slice(i, j)
      i = j
    } else if (c === '/' && query[i + 1] === '*') {
      let j = query.indexOf('*/', i + 2)
      j = j === -1 ? n : j + 2
      out += query.slice(i, j)
      i = j
    } else if (c === '?') {
      if (next >= params.length) {
        throw new Error(
          `The query has more placeholders than parameters (${params.length})`,
        )
      }
      out += escape(params[next++])
      i++
    } else {
      out += c
      i++
    }
  }
  if (next !== params.length) {
    throw new Error(
      `The query has ${next} placeholders but ${params.length} parameters were given`,
    )
  }
  return out
}
