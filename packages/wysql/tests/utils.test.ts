import { describe, it, expect } from 'vitest'
import { escape, escapeId, formatQuery } from '../src/index.js'

describe('formatQuery', () => {
  it('replaces placeholders with escaped values', () => {
    expect(formatQuery('SELECT ?, ?, ?, ?, ?', [1, 'a', null, true, 10n])).toBe(
      "SELECT 1, 'a', NULL, true, 10",
    )
  })

  it('escapes strings', () => {
    expect(escape("it's a \\ \n test")).toBe("'it\\'s a \\\\ \\n test'")
  })

  it('leaves placeholders in literals, identifiers and comments alone', () => {
    expect(
      formatQuery(
        "SELECT '?', \"?\", `?`, ? -- ?\n/* ? */ # ?\n, 'it''s ?', 'a\\'?'",
        [5],
      ),
    ).toBe("SELECT '?', \"?\", `?`, 5 -- ?\n/* ? */ # ?\n, 'it''s ?', 'a\\'?'")
  })

  it('formats binary, arrays, dates and objects', () => {
    expect(escape(new Uint8Array([1, 255]))).toBe("X'01ff'")
    expect(formatQuery('SELECT 1 IN (?)', [[1, 2, 'x']])).toBe(
      "SELECT 1 IN (1, 2, 'x')",
    )
    expect(escape(new Date(Date.UTC(2024, 0, 2, 3, 4, 5, 6)))).toBe(
      "'2024-01-02 03:04:05.006'",
    )
    expect(escape({ a: 1 })).toBe('\'{\\"a\\":1}\'')
  })

  it('checks the number of parameters', () => {
    expect(() => formatQuery('SELECT ?', [1, 2])).toThrow()
    expect(() => formatQuery('SELECT ?, ?', [1])).toThrow()
  })

  it('quotes identifiers', () => {
    expect(escapeId('a`b')).toBe('`a``b`')
  })
})
