# Getting started with wysql

wysql can be used in both Node.js and the browser, and with any JavaScript framework.

## Install and start in Node.js

Install into your project:

::: code-group

```bash [npm]
npm install @tdrz/wysql
```

```bash [pnpm]
pnpm install @tdrz/wysql
```

```bash [yarn]
yarn add @tdrz/wysql
```

:::

wysql needs Node.js 24 or newer, and it is an ES module: import it from an ES module (`"type": "module"` in your `package.json`, or a `.mjs` file).

To use the in-memory MySQL:

```js
import { WySQL } from '@tdrz/wysql'

const db = new WySQL()
```

or to persist to the native filesystem:

```js
const db = new WySQL('./path/to/mysqldata')
```

The first start creates a new database, which takes a few seconds. A data directory on disk is reused by the next start.

## Install and start in the browser

It can be installed and imported using your usual package manager:

```js
import { WySQL } from '@tdrz/wysql'
```

Then for an in-memory MySQL:

```js
const db = new WySQL()
```

There are two things to set up for the browser:

- The page has to be cross-origin isolated, as the server uses WebAssembly threads. See [cross-origin isolation](./bundler-support.md#cross-origin-isolation) for the two HTTP headers this takes.
- Some bundlers need configuration, see [bundler support](./bundler-support.md).

A current Chrome or Firefox is needed. In the browser the database is kept in memory; see [filesystems](./filesystems.md) for how to save and restore it.

## Making a query

There are two methods for querying the database, `.query` and `.exec`. The former supports parameters, while the latter returns the results of multiple statements.

First, let's create a table and insert some test data using the `.exec` method:

```js
await db.exec(`
  CREATE TABLE IF NOT EXISTS todo (
    id INT AUTO_INCREMENT PRIMARY KEY,
    task TEXT,
    done BOOLEAN DEFAULT false
  );
  INSERT INTO todo (task, done) VALUES ('Install wysql from NPM', true);
  INSERT INTO todo (task, done) VALUES ('Load wysql', true);
  INSERT INTO todo (task, done) VALUES ('Create a table', true);
  INSERT INTO todo (task, done) VALUES ('Insert some data', true);
  INSERT INTO todo (task) VALUES ('Update a task');
`)
```

The `.exec` method is perfect for migrations and batch inserts with raw SQL.

Now, let's retrieve an item using `.query` method:

```js
const ret = await db.query(`
  SELECT * from todo WHERE id = 1;
`)
console.log(ret.rows)
```

Output:

```js
;[
  {
    id: 1,
    task: 'Install wysql from NPM',
    done: 1,
  },
]
```

(`BOOLEAN` is an alias of `TINYINT(1)` in MySQL, so `done` is a number.)

## Using parameterised queries

When working with user supplied values, it's always best to use parameterized queries; these are supported on the `.query` method. Each `?` in the query is replaced by the next parameter.

We can use this to update a task:

```js
const ret = await db.query('UPDATE todo SET task = ?, done = ? WHERE id = ?', [
  'Update a task using parameterized queries',
  true,
  5,
])
```

## Closing

The server keeps running until you close it, and it keeps a Node.js process alive:

```js
await db.close()
```

## What next?

- To learn more about [querying](./api.md#query) and [transactions](./api.md#transaction) along with the other methods and options available, you can read the main [wysql API documentation](./api.md).

- The [filesystems](./filesystems.md) page describes where the database is kept and how to save and restore it.

- For help configuring wysql with your bundler, and the HTTP headers it needs in the browser, see the [bundler support](./bundler-support.md) page.

- There is a [REPL component](./repl.md) that can be easily embedded into a web-app to aid in debugging and development, or as part of a database application itself.
