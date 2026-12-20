# wysql

MySQL in WASM: a WebAssembly build of the MySQL server (`mysqld`) packaged
with a TypeScript client. There is no network involved; SQL goes straight
into a session inside the server.

```ts
import { WySQL } from '@tdrz/wysql'

const db = await WySQL.create() // in memory
// const db = await WySQL.create('./my-datadir')   // Node.js: kept on disk

await db.exec(`
  CREATE TABLE todo (id INT AUTO_INCREMENT PRIMARY KEY, task TEXT, done BOOL);
  INSERT INTO todo (task, done) VALUES ('install wysql', true);
`)
const res = await db.query('SELECT * FROM todo WHERE done = ?', [true])
res.rows // [{ id: 1, task: 'install wysql', done: 1 }]
res.fields // [{ name: 'id', dataTypeID: 3, ... }, ...]

await db.close()
```

## API

- `new WySQL(dataDir?, options?)` / `await WySQL.create(dataDir?, options?)`
  starts a server. A new database is initialized on first start
  (`mysqld --initialize-insecure`, a few seconds) and the database `wysql`
  is created and selected.
- `query(sql, params?, options?)` runs one statement; `?` placeholders are
  replaced by the escaped parameters. Returns `{ rows, fields, affectedRows,
insertId, warnings }`.
- `` sql`SELECT ${value}` `` is the template tag form of `query`.
- `exec(sql, options?)` runs several `;` separated statements and returns
  one result per statement.
- `transaction(async (tx) => { ... })` commits when the callback resolves
  and rolls back when it throws or calls `tx.rollback()`.
- `dumpDataDir()` returns the data directory as a tarball, which the option
  `loadDataDir` starts a new instance from.
- `close()` shuts the server down.

Statement errors are thrown as `SqlError` with the MySQL `code` and
`sqlState`.

Options: `dataDir`, `database`, `debug` (1 prints the server log),
`loadDataDir`, `parsers`, `startParams` (extra `mysqld` options),
`initParams`, `onStdout`, `onStderr`.

### Values

Integers and floating point values are numbers, `BIGINT` values outside the
safe integer range are `BigInt`, `JSON` columns are parsed, binary strings
(`BLOB`, `VARBINARY`, ...) are `Uint8Array`. `DECIMAL` and the date and time
types are strings as the `mysql` client prints them. `options.parsers`
overrides the conversion per column type (see the exported `types`).

## Requirements and limits

- Node.js 24+, or a current Chrome/Firefox on a cross-origin isolated page
  (`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy:
require-corp`): the server is wasm64 and uses threads.
- ESM only.
- One SQL session per instance; statements run one after another.
- Parameters are escaped on the client (no server-side prepared statements).
- In the browser the database lives in memory only; use `dumpDataDir()` to
  keep it.
- With a bundler, keep the package out of dependency pre-bundling (Vite:
  `optimizeDeps: { exclude: ['@tdrz/wysql'] }`).

## Development

`pnpm wasm:build` in the repository root puts `mysqld.js`, `mysqld.wasm` and
`mysqld.data` into `release/`; `pnpm build` bundles `src/` and copies them
to `dist/`. `pnpm test` runs the tests in Node.js against `src/` and
`release/`; `pnpm test:web` runs `dist/` in headless Chromium.
