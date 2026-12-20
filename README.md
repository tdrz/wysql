# wysql

MySQL in WASM, packaged as a TypeScript library: run a real MySQL server in
Node.js or in the browser, without installing anything else. The project is
modelled on [PGlite](https://github.com/electric-sql/pglite) (Postgres in
WASM) and follows its structure and commands.

```ts
import { WySQL } from '@tdrz/wysql'

const db = await WySQL.create()
await db.exec(`
  CREATE TABLE todo (id INT AUTO_INCREMENT PRIMARY KEY, task TEXT);
  INSERT INTO todo (task) VALUES ('try wysql');
`)
const res = await db.query('SELECT * FROM todo WHERE id = ?', [1])
console.log(res.rows) // [ { id: 1, task: 'try wysql' } ]
await db.close()
```

## Layout

| Path                  | What                                                                                      |
| --------------------- | ----------------------------------------------------------------------------------------- |
| `mysql-server-wysql/`        | git submodule: MySQL server, branch `9.7-wysql`, with the Emscripten port and the builder |
| `packages/wysql`      | the TypeScript library around the wasm build                                              |
| `packages/wysql-repl` | an interactive SQL REPL for the browser (React component and web component)               |
| `docs/`               | the documentation site ([VitePress](https://vitepress.dev)), with a REPL in the page      |

`mysql-server-wysql` builds `mysqld` to WebAssembly (wasm64 with threads) inside a
docker image that holds all build dependencies; see
`mysql-server-wysql/README-WYSQL-DEV.md`.

## Requirements

- Node.js 24 or newer (wasm64 support), pnpm, docker
- Browsers: wasm64 and threads are needed, so a current Chrome or Firefox,
  and the page must be cross-origin isolated (`Cross-Origin-Opener-Policy:
same-origin` and `Cross-Origin-Embedder-Policy: require-corp`, on
  `http://localhost` or https).

## Building

```sh
git -c protocol.file.allow=always submodule update --init   # MySQL sources
pnpm install

pnpm wasm:build      # build mysqld to wasm in docker, copy it to packages/wysql/release
pnpm ts:build        # build the TypeScript packages
pnpm build:all       # both

pnpm wasm:build:debug   # same, as debug builds (DEBUG=true):
pnpm ts:build:debug     # unoptimized wasm with DWARF and assertions,
pnpm build:all:debug    # unminified TypeScript
```

The first `wasm:build` also builds the docker image `wysql-builder` and
takes a while; later builds are incremental (build trees are kept in
`mysql-server-wysql/build-wysql/`).

## Testing

```sh
pnpm test                               # all packages
pnpm -C packages/wysql test             # library tests (Node.js)
pnpm -C packages/wysql test:web         # library in a headless browser
pnpm -C packages/wysql-repl dev         # REPL at http://localhost:5173
```

## Documentation

The documentation site lives in `docs/`. Its pages embed the REPL, so build
the packages first (`pnpm build:all`, or `pnpm ts:build` when the wasm build
is already there).

```sh
pnpm -C docs dev        # dev server at http://localhost:5173
pnpm -C docs build      # static site in docs/.vitepress/dist
pnpm -C docs preview    # serve the built site at http://localhost:4173
```

The site has to be served cross-origin isolated, like every page that runs
wysql. The dev and preview servers do that; `docs/public/_headers` sets the
headers on Netlify and Cloudflare Pages, other hosts need them configured.

## License

MySQL is licensed under the GPL version 2, and so are the wasm build and
the packages that contain it.
