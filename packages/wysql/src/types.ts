// MySQL column types (enum_field_types), as reported in `fields[].dataTypeID`.
export const DECIMAL = 0,
  TINY = 1,
  SHORT = 2,
  LONG = 3,
  FLOAT = 4,
  DOUBLE = 5,
  NULL = 6,
  TIMESTAMP = 7,
  LONGLONG = 8,
  INT24 = 9,
  DATE = 10,
  TIME = 11,
  DATETIME = 12,
  YEAR = 13,
  VARCHAR = 15,
  BIT = 16,
  VECTOR = 242,
  JSON = 245,
  NEWDECIMAL = 246,
  ENUM = 247,
  SET = 248,
  TINY_BLOB = 249,
  MEDIUM_BLOB = 250,
  LONG_BLOB = 251,
  BLOB = 252,
  VAR_STRING = 253,
  STRING = 254,
  GEOMETRY = 255

/** Character set number of binary strings (BINARY, VARBINARY, BLOB, ...). */
export const BINARY_CHARSET = 63

/** Column metadata as the wasm_sql server plugin reports it. */
export interface RawColumn {
  name: string
  orgName: string
  table: string
  orgTable: string
  db: string
  type: number
  length: number
  flags: number
  decimals: number
  charset: number
}

/** Converts a value as received from the server into its JavaScript value. */
export type Parser = (value: any, column: RawColumn) => any

/** Parsers by column type; they replace the default conversion of that type. */
export interface ParserOptions {
  [mysqlType: number]: Parser
}

const BINARY_STRING_TYPES = new Set([
  VARCHAR,
  BIT,
  VECTOR,
  TINY_BLOB,
  MEDIUM_BLOB,
  LONG_BLOB,
  BLOB,
  VAR_STRING,
  STRING,
  GEOMETRY,
])

export function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length >>> 1)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substring(i * 2, i * 2 + 2), 16)
  }
  return bytes
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = ''
  for (const byte of bytes) hex += byte.toString(16).padStart(2, '0')
  return hex
}

/**
 * The default conversion. The server already sends integers and floating
 * point values as numbers, NULL as null and everything else as text:
 *  - BIGINT values outside the safe integer range arrive as strings and
 *    become BigInt,
 *  - JSON columns are parsed,
 *  - binary strings (BINARY, VARBINARY, BLOB, BIT, GEOMETRY) arrive
 *    hex-encoded and become Uint8Array,
 *  - DECIMAL, DATE, TIME, DATETIME and TIMESTAMP stay strings, formatted as
 *    the mysql client shows them, so no precision or time zone is invented.
 */
export function parseValue(
  value: any,
  column: RawColumn,
  parsers?: ParserOptions,
): any {
  if (value === null) return null
  const custom = parsers?.[column.type]
  if (custom) return custom(value, column)
  if (typeof value !== 'string') return value
  switch (column.type) {
    case LONGLONG:
      return BigInt(value)
    case JSON:
      return globalThis.JSON.parse(value)
    default:
      if (
        column.charset === BINARY_CHARSET &&
        BINARY_STRING_TYPES.has(column.type)
      ) {
        return hexToBytes(value)
      }
      return value
  }
}
