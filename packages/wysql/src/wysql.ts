import MysqldModFactory, {
  type MysqldMod,
  type MysqldModOptions,
} from './mysqldMod.js'
import {
  readDataDir,
  writeDataDir,
  dumpTar,
  loadTar,
  type DataDirFiles,
} from './datadir.js'
import { SqlError, TransactionClosedError } from './errors.js'
import type {
  DebugLevel,
  DumpTarCompressionOptions,
  FieldInfo,
  QueryOptions,
  Results,
  Transaction,
  WySQLInterface,
  WySQLOptions,
} from './interface.js'
import { parseValue, type ParserOptions, type RawColumn } from './types.js'
import { Mutex, escapeId, formatQuery } from './utils.js'

/** Where mysqld sees its data directory in the Emscripten filesystem. */
const DATADIR = '/data'

// Options for both the initialization and the server run. The defaults of
// mysqld are sized for a dedicated server; these keep the memory use down.
const BASE_ARGS = [
  '--no-defaults',
  `--datadir=${DATADIR}`,
  '--skip-log-bin',
  '--innodb-redo-log-capacity=32M',
  '--innodb-buffer-pool-size=64M',
]

// The files mysqld.js loads at startup; they sit next to it. Static URLs, so
// that bundlers can find the files. (The paths are rewritten to './' in the
// bundle, see scripts/bundle-wasm.ts.)
const ASSETS: Record<string, () => URL> = {
  'mysqld.wasm': () => new URL('../release/mysqld.wasm', import.meta.url),
  'mysqld.data': () => new URL('../release/mysqld.data', import.meta.url),
}

/** How many lines of the server log are kept for error messages. */
const LOG_TAIL = 30

/** A result as the wasm_sql server plugin sends it. */
type RawResult =
  | { columns: RawColumn[]; rows: unknown[][]; warnings: number }
  | { affectedRows: number; insertId: number; warnings: number; info: string }

interface RawResponse {
  results: RawResult[]
  error: null | { code: number; sqlState: string; message: string }
}

interface PendingQuery {
  sql: string
  resolve: (response: RawResponse) => void
  reject: (error: Error) => void
}

function isNode() {
  return typeof process !== 'undefined' && !!process.versions?.node
}

export class WySQL implements WySQLInterface {
  readonly waitReady: Promise<void>
  readonly debug: DebugLevel

  #options: WySQLOptions
  #dataDir?: string // host directory (Node.js); undefined = in memory
  #mod?: MysqldMod
  #ready = false
  #closing = false
  #closed = false
  #exited?: Promise<number>
  #pending = new Map<number, PendingQuery>()
  #nextId = 1
  #mutex = new Mutex()
  #logTail: string[] = []
  #parsers?: ParserOptions

  /**
   * Starts a MySQL server. It is usable once `waitReady` resolves; queries
   * made before that wait for it.
   *
   * @param dataDir 'memory://' (default) or, in Node.js, a directory path
   * @param options see WySQLOptions
   */
  constructor(dataDir?: string, options?: WySQLOptions)
  constructor(options?: WySQLOptions)
  constructor(
    dataDirOrOptions: string | WySQLOptions = {},
    options: WySQLOptions = {},
  ) {
    if (typeof dataDirOrOptions === 'string') {
      this.#options = { ...options, dataDir: dataDirOrOptions }
    } else {
      this.#options = { ...dataDirOrOptions }
    }
    this.debug = this.#options.debug ?? 0
    this.#parsers = this.#options.parsers
    this.waitReady = this.#init()
    // Startup errors surface on the first use (or on waitReady).
    this.waitReady.catch(() => {})
  }

  /** Starts a server and resolves once it is ready. */
  static async create(dataDir?: string, options?: WySQLOptions): Promise<WySQL>
  static async create(options?: WySQLOptions): Promise<WySQL>
  static async create(
    dataDirOrOptions?: string | WySQLOptions,
    options?: WySQLOptions,
  ): Promise<WySQL> {
    const db = new WySQL(dataDirOrOptions as string, options)
    await db.waitReady
    return db
  }

  get ready() {
    return this.#ready && !this.#closing && !this.#closed
  }

  get closed() {
    return this.#closed
  }

  /** The Emscripten module of the running server. */
  get Module(): MysqldMod {
    return this.#mod!
  }

  async #init() {
    if ((globalThis as any).crossOriginIsolated === false) {
      const insecure = (globalThis as any).isSecureContext === false
      throw new Error(
        'wysql needs a cross-origin isolated page for WebAssembly threads: ' +
          (insecure
            ? `${globalThis.location?.origin} is not a secure context, so ` +
              'the browser ignores the isolation headers. Use ' +
              'http://localhost or https.'
            : 'serve it with the headers "Cross-Origin-Opener-Policy: ' +
              'same-origin" and "Cross-Origin-Embedder-Policy: require-corp".'),
      )
    }

    let files: DataDirFiles | undefined
    if (this.#options.loadDataDir) {
      files = await loadTar(this.#options.loadDataDir)
    }

    let needsInit = !files
    const dataDir = this.#options.dataDir
    if (dataDir && dataDir !== 'memory://') {
      if (!isNode()) {
        throw new Error(
          `dataDir '${dataDir}': only in-memory databases are supported outside Node.js`,
        )
      }
      const fs = await import('fs')
      const path = await import('path')
      const url = await import('url')
      this.#dataDir = dataDir.startsWith('file://')
        ? dataDir.startsWith('file:///')
          ? url.fileURLToPath(dataDir)
          : path.resolve(dataDir.slice('file://'.length))
        : path.resolve(dataDir)
      fs.mkdirSync(this.#dataDir, { recursive: true })
      const empty = fs.readdirSync(this.#dataDir).length === 0
      if (!empty) {
        if (files) {
          throw new Error(
            `loadDataDir needs an empty dataDir, but ${this.#dataDir} is not empty`,
          )
        }
        needsInit = false
      }
    }

    if (needsInit) {
      // Like initdb: a first run of mysqld creates the system tables and
      // exits. An in-memory data directory is carried over to the server.
      const init = await this.#startMysqld(
        [
          ...BASE_ARGS,
          '--initialize-insecure',
          ...(this.#options.initParams ?? []),
        ],
        {},
      )
      const code = await init.exited
      if (code !== 0) {
        throw new Error(
          `Initializing the data directory failed (mysqld exit code ${code})` +
            this.#logForError(),
        )
      }
      if (!this.#dataDir) files = readDataDir(init.mod.FS, DATADIR)
    }

    let resolveReady!: () => void
    let rejectReady!: (error: Error) => void
    const sessionReady = new Promise<void>((resolve, reject) => {
      resolveReady = resolve
      rejectReady = reject
    })

    const server = await this.#startMysqld(
      [...BASE_ARGS, '--skip-networking', ...(this.#options.startParams ?? [])],
      {
        files,
        wasmSqlFetch: (id) => this.#pending.get(id)?.sql ?? null,
        wasmSqlDeliver: (id, json) => {
          let response: any
          try {
            response = JSON.parse(json)
          } catch (e) {
            response = {
              results: [],
              error: {
                code: 0,
                sqlState: 'HY000',
                message: `Bad result from the server: ${(e as Error).message}`,
              },
            }
          }
          if (id === -1) {
            if (response.ready) resolveReady()
            else rejectReady(new Error(`wasm_sql: ${response.fatal}`))
            return
          }
          const pending = this.#pending.get(id)
          if (!pending) return
          this.#pending.delete(id)
          pending.resolve(response)
        },
      },
    )
    this.#mod = server.mod
    this.#exited = server.exited.then((code) => {
      this.#closed = true
      const error = new Error(
        `mysqld exited (code ${code})` + (code ? this.#logForError() : ''),
      )
      for (const pending of this.#pending.values()) pending.reject(error)
      this.#pending.clear()
      rejectReady(error)
      return code
    })

    await sessionReady
    this.#ready = true

    const database =
      this.#options.database === undefined ? 'wysql' : this.#options.database
    if (database) {
      await this.#execRaw(
        `CREATE DATABASE IF NOT EXISTS ${escapeId(database)}; USE ${escapeId(database)}`,
      )
    }
  }

  /** Instantiates mysqld; resolves once main() has been started. */
  async #startMysqld(
    args: string[],
    extra: Partial<MysqldModOptions> & { files?: DataDirFiles },
  ): Promise<{ mod: MysqldMod; exited: Promise<number> }> {
    const { files, ...handlers } = extra
    let resolveExit!: (code: number) => void
    const exited = new Promise<number>((resolve) => {
      resolveExit = resolve
    })
    const log = (text: string) => {
      this.#logTail.push(text)
      if (this.#logTail.length > LOG_TAIL) this.#logTail.shift()
    }
    const options: MysqldModOptions = {
      arguments: args,
      preRun: [
        (mod) => {
          mod.FS.mkdirTree(DATADIR)
          if (this.#dataDir) {
            mod.FS.mount(mod.NODEFS, { root: this.#dataDir }, DATADIR)
          }
          if (files) writeDataDir(mod.FS, DATADIR, files)
        },
      ],
      print: (text) => {
        if (this.debug > 0) console.log(text)
        this.#options.onStdout?.(text)
      },
      printErr: (text) => {
        log(text)
        if (this.debug > 0) console.error(text)
        this.#options.onStderr?.(text)
      },
      locateFile: (file, prefix) => {
        const url = ASSETS[file]?.()
        if (!url) return prefix + file
        return isNode()
          ? process.getBuiltinModule('url').fileURLToPath(url)
          : url.href
      },
      onExit: (code) => resolveExit(code),
      onAbort: (what) => {
        log(`mysqld aborted: ${what}`)
        resolveExit(-1)
      },
      ...handlers,
    }
    const mod = await MysqldModFactory(options)
    return { mod, exited }
  }

  #logForError() {
    return this.#logTail.length
      ? '. Server log:\n' + this.#logTail.join('\n')
      : ''
  }

  async #checkReady() {
    if (this.#closing || this.#closed) throw new Error('WySQL is closed')
    if (!this.#ready) await this.waitReady
  }

  /** Sends SQL text to the server session and returns its raw answer. */
  #send(sql: string): Promise<RawResponse> {
    if (this.#closed) return Promise.reject(new Error('WySQL is closed'))
    const id = this.#nextId++
    return new Promise<RawResponse>((resolve, reject) => {
      this.#pending.set(id, { sql, resolve, reject })
      if (this.#mod!._wasmsql_submit(id) !== 0) {
        this.#pending.delete(id)
        reject(new Error('The SQL session of the server is not running'))
      }
    })
  }

  async #execRaw(sql: string, options?: QueryOptions): Promise<Results[]> {
    const response = await this.#send(sql)
    if (response.error) throw new SqlError(response.error, sql)
    const rowMode = options?.rowMode ?? 'object'
    const parsers = options?.parsers ?? this.#parsers
    return response.results.map((raw): Results => {
      if (!('columns' in raw)) {
        return {
          rows: [],
          fields: [],
          affectedRows: raw.affectedRows,
          insertId: raw.insertId,
          warnings: raw.warnings,
        }
      }
      const columns = raw.columns
      const fields: FieldInfo[] = columns.map((c) => ({
        name: c.name,
        dataTypeID: c.type,
        table: c.table,
        database: c.db,
        length: c.length,
        flags: c.flags,
        decimals: c.decimals,
        charset: c.charset,
      }))
      const rows = raw.rows.map((row) => {
        const values = row.map((v, i) => parseValue(v, columns[i], parsers))
        if (rowMode === 'array') return values
        const obj: Record<string, any> = {}
        for (let i = 0; i < columns.length; i++) {
          obj[columns[i].name] = values[i]
        }
        return obj
      })
      return { rows, fields, affectedRows: 0, warnings: raw.warnings }
    })
  }

  async #queryRaw<T>(
    query: string,
    params?: any[],
    options?: QueryOptions,
  ): Promise<Results<T>> {
    const results = await this.#execRaw(formatQuery(query, params), options)
    return (results[results.length - 1] ?? {
      rows: [],
      fields: [],
      affectedRows: 0,
      warnings: 0,
    }) as Results<T>
  }

  async query<T>(
    query: string,
    params?: any[],
    options?: QueryOptions,
  ): Promise<Results<T>> {
    await this.#checkReady()
    return this.#mutex.runExclusive(() =>
      this.#queryRaw<T>(query, params, options),
    )
  }

  async sql<T>(
    sqlStrings: TemplateStringsArray,
    ...params: any[]
  ): Promise<Results<T>> {
    return this.query<T>(sqlStrings.join('?'), params)
  }

  async exec(query: string, options?: QueryOptions): Promise<Array<Results>> {
    await this.#checkReady()
    return this.#mutex.runExclusive(() => this.#execRaw(query, options))
  }

  async transaction<T>(callback: (tx: Transaction) => Promise<T>): Promise<T> {
    await this.#checkReady()
    return this.#mutex.runExclusive(async () => {
      await this.#execRaw('START TRANSACTION')
      let closed = false
      const check = () => {
        if (closed) throw new TransactionClosedError()
      }
      const tx: Transaction = {
        query: async <R>(
          query: string,
          params?: any[],
          options?: QueryOptions,
        ) => {
          check()
          return this.#queryRaw<R>(query, params, options)
        },
        sql: async <R>(sqlStrings: TemplateStringsArray, ...params: any[]) => {
          check()
          return this.#queryRaw<R>(sqlStrings.join('?'), params)
        },
        exec: async (query: string, options?: QueryOptions) => {
          check()
          return this.#execRaw(query, options)
        },
        rollback: async () => {
          check()
          closed = true
          await this.#execRaw('ROLLBACK')
        },
        get closed() {
          return closed
        },
      }
      try {
        const result = await callback(tx)
        if (!closed) {
          closed = true
          await this.#execRaw('COMMIT')
        }
        return result
      } catch (e) {
        if (!closed) {
          closed = true
          await this.#execRaw('ROLLBACK')
        }
        throw e
      }
    })
  }

  async runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    return this.#mutex.runExclusive(fn)
  }

  async dumpDataDir(
    compression?: DumpTarCompressionOptions,
  ): Promise<File | Blob> {
    await this.#checkReady()
    return this.#mutex.runExclusive(async () => {
      // Taken while the server runs: starting from it is like starting
      // after a power cut, which InnoDB recovers from.
      const files = readDataDir(this.#mod!.FS, DATADIR)
      return dumpTar(files, 'mysqldata', compression)
    })
  }

  /** Shuts the server down cleanly. */
  async close(): Promise<void> {
    if (this.#closed || this.#closing) return
    this.#closing = true
    try {
      await this.waitReady
    } catch {
      // Startup failed: there is nothing to shut down unless mysqld is up.
    }
    if (this.#mod && this.#exited && !this.#closed) {
      await this.#mutex.runExclusive(async () => {
        this.#mod!._wasmsql_shutdown()
      })
      await this.#exited
    }
    this.#closed = true
  }

  async [Symbol.asyncDispose]() {
    await this.close()
  }
}
