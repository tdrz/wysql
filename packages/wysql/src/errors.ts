/** An error reported by the MySQL server for a statement. */
export class SqlError extends Error {
  /** MySQL error number, e.g. 1146 (ER_NO_SUCH_TABLE). */
  readonly code: number
  /** Five character SQLSTATE, e.g. '42S02'. */
  readonly sqlState: string
  /** The SQL text that was sent to the server. */
  readonly query?: string

  constructor(
    error: { code: number; sqlState: string; message: string },
    query?: string,
  ) {
    super(error.message)
    this.name = 'SqlError'
    this.code = error.code
    this.sqlState = error.sqlState
    this.query = query
  }
}

/** Thrown when a transaction object is used after it was committed or rolled back. */
export class TransactionClosedError extends Error {
  constructor() {
    super('The transaction is closed')
    this.name = 'TransactionClosedError'
  }
}
