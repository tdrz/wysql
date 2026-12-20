# What is wysql

wysql is a [WASM](https://webassembly.org/) build of the MySQL server (`mysqld`) packaged into a TypeScript/JavaScript client library, that enables you to run MySQL in [Node.js](https://nodejs.org/) and the browser, with no need to install any other dependencies. It is to MySQL what [PGlite](https://pglite.dev) is to Postgres, and it follows PGlite's API and project structure.

Getting started with wysql is simple: just install and import the NPM package, then create your embedded database:

```js
import { WySQL } from '@tdrz/wysql'

const db = new WySQL()
await db.query("select 'Hello world' as message;")
// -> { rows: [ { message: "Hello world" } ] }
```

It can be used as an ephemeral in-memory database, or with persistence to the file system in Node.js.

wysql does not use a Linux virtual machine - it is simply MySQL in WASM. There is no network involved either: SQL goes straight into a session inside the server.

There are many use cases for an embedded MySQL:

- **Unit and CI testing**<br>
  Each test can have its own fresh MySQL, with nothing to install or to start on the CI machine.

- **Local development**<br>
  You can use wysql as an alternative to a full local MySQL for development; simplifying your development environments.

- **Remote development, or local web containers**<br>
  As wysql is a plain NPM package it can be embedded into remote containerised development environments, or in-browser [web containers](https://webcontainers.io).

- **Teaching and demos**<br>
  A page can ship a real MySQL to try SQL in, like the [REPL](../repl/index.md) on this site.

## Current limits

wysql is young. These are the things to know before you build on it:

- It needs Node.js 24 or newer, or a current Chrome or Firefox: the server is a 64-bit WASM build that uses threads. In the browser the page has to be [cross-origin isolated](./bundler-support.md#cross-origin-isolation).
- The package is ESM only.
- Each instance has one SQL session; statements run one after another.
- Query parameters are escaped on the client; there are no server-side prepared statements.
- In the browser the database lives in memory only. Use [`dumpDataDir()`](./api.md#dumpdatadir) to keep it.
- The WASM build is about 14 MB compressed (42 MB uncompressed), and a new database takes a few seconds to initialize.

Read more in our [getting started guide](./index.md).
