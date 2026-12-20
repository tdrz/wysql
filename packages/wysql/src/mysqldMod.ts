import MysqldModFactory from '../release/mysqld.js'

/** The parts of the Emscripten module of mysqld that wysql uses. */
export interface MysqldMod {
  FS: typeof FS
  MEMFS: Emscripten.FileSystemType
  NODEFS: Emscripten.FileSystemType
  ENV: Record<string, string>
  /** Queues request `id` for the wasm_sql plugin; 0 on success. */
  _wasmsql_submit: (id: number) => number
  /** Asks the server to shut down after the queued requests. */
  _wasmsql_shutdown: () => number
}

export interface MysqldModOptions {
  /** mysqld command line (without the program name). */
  arguments: string[]
  preRun?: Array<(mod: MysqldMod) => void>
  print?: (text: string) => void
  printErr?: (text: string) => void
  onExit?: (code: number) => void
  onAbort?: (what: unknown) => void
  locateFile?: (file: string, prefix: string) => string
  /** Called by the wasm_sql plugin to read the SQL text of a request. */
  wasmSqlFetch?: (id: number) => string | null
  /**
   * Called by the wasm_sql plugin with the result of a request as JSON, or
   * with id -1 once its session is ready ({"ready":true}) or could not be
   * opened ({"fatal":"..."}).
   */
  wasmSqlDeliver?: (id: number, json: string) => void
}

type MysqldFactory = (moduleOverrides: MysqldModOptions) => Promise<MysqldMod>

export default MysqldModFactory as MysqldFactory
