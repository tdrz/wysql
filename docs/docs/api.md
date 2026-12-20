---
outline: [2, 3]
---

# wysql API

## Main Constructor

The main constructor is imported as:

```ts
import { WySQL } from '@tdrz/wysql'
```

The preferred way to create a wysql instance is with the `WySQL.create()` static method that returns a promise, resolving to the new instance.

`await WySQL.create(dataDir: string, options: WySQLOptions)`<br />
`await WySQL.create(options: WySQLOptions)`

This awaits the [`.waitReady`](#waitready) promise, ensuring that the server has fully started, and reports a failed start right there.

A new instance can also be created using the `new WySQL()` constructor.

`new WySQL(dataDir: string, options: WySQLOptions)`<br/>
`new WySQL(options: WySQLOptions)`

On its first start a new database is initialized (as `mysqld --initialize-insecure` does), which takes a few seconds. Then the database `wysql` is created and selected, see the [`database`](#options) option.

#### `dataDir`

Path to the directory for storing the MySQL database. You can provide a URI scheme for the storage backends:

- `file://` or unprefixed<br />
  File system storage, available in Node.js.
- `memory://`<br />
  In-memory ephemeral storage, available in all platforms. This is the default.

See [Filesystems](./filesystems.md).

#### `options`

- `dataDir?: string`<br />
  The directory in which to store the MySQL database when not provided as the first argument.
- `database?: string | null`<br />
  The database to create, if it does not exist, and to select at startup. It defaults to `wysql`. Pass `null` to start without a selected database.
- `debug?: 0 | 1`<br />
  With `1` the server log is sent to the console.
- `loadDataDir?: Blob | File`<br />
  A tarball of a wysql data directory to load when the database starts. This should be a tarball produced from the related [`.dumpDataDir()`](#dumpdatadir) method.
- `parsers?: ParserOptions` <br />
  An object of type `{ [mysqlType: number]: (value: any, column: RawColumn) => any }` mapping MySQL column types to parser functions, which replace the [default conversion](#values) of that type. The `types` export has a constant for each MySQL column type.

  ```ts
  import { WySQL, types } from '@tdrz/wysql'

  const db = await WySQL.create({
    parsers: {
      // DECIMAL values are strings by default
      [types.NEWDECIMAL]: (value) => Number(value),
    },
  })
  ```

- `startParams?: string[]` <br />
  An array of strings that will be passed to the server as extra command line options. This is the set of options one would pass to a native `mysqld`.

  ```ts
  import { WySQL } from '@tdrz/wysql'

  const db = await WySQL.create({
    startParams: ['--sql-mode=ANSI_QUOTES'],
  })
  ```

- `initParams?: string[]` <br />
  An array of strings that will be passed to the one-time run of the server that initializes a new database (`mysqld --initialize-insecure`).

  ```ts
  import { WySQL } from '@tdrz/wysql'

  const db = await WySQL.create({
    initParams: ['--lower-case-table-names=1'],
    startParams: ['--lower-case-table-names=1'],
  })
  ```

- `onStdout?: (text: string) => void` <br />
  Called with each line the server writes to its standard output.
- `onStderr?: (text: string) => void` <br />
  Called with each line of the server log (its standard error).

## Methods

### query

`.query<T>(query: string, params?: any[], options?: QueryOptions): Promise<Results<T>>`

Execute a single statement, optionally with parameters.

Each `?` placeholder in the query is replaced by the next parameter, [escaped](#query-parameters) as an SQL literal. Placeholders inside string literals, quoted identifiers and comments are left alone.

Returns single [result object](#results-t-objects).

##### Example

```ts
await db.query('INSERT INTO test (name) VALUES (?);', ['test'])
// { rows: [], fields: [], affectedRows: 1, insertId: 1, warnings: 0 }
```

##### Query Options

The `query` and `exec` methods take an optional `options` objects with the following parameters:

- `rowMode: "object" | "array"` <br />
  The returned row object type, either an object of `fieldName: value` mappings or an array of positional values. Defaults to `"object"`.
- `parsers: ParserOptions` <br />
  An object mapping MySQL column types to parser functions. This option overrides any parsers set at the instance level.
  ```ts
  import { types } from '@tdrz/wysql'
  await db.query(`SELECT * FROM test WHERE name = ?;`, ['test'], {
    parsers: {
      [types.BLOB]: (value) => value.toUpperCase(),
    },
  })
  ```

##### Query Parameters

Parameters are converted to SQL literals on the client; wysql does not use server-side prepared statements.

| JavaScript value            | SQL                                                    |
| --------------------------- | ------------------------------------------------------ |
| `null`, `undefined`         | `NULL`                                                 |
| `number`, `bigint`          | the number (`NaN` and the infinities are refused)      |
| `boolean`                   | `true`, `false`                                        |
| `string`                    | a quoted and escaped string                            |
| `Date`                      | `'YYYY-MM-DD HH:MM:SS.mmm'` in UTC                     |
| `Uint8Array`, `ArrayBuffer` | a hexadecimal literal, `X'...'`                        |
| `Array`                     | the escaped elements separated by commas, for `IN (?)` |
| any other object            | the object as a JSON string                            |

```ts
await db.query('SELECT * FROM test WHERE id IN (?)', [[1, 2, 3]])
// runs SELECT * FROM test WHERE id IN (1, 2, 3)
```

The functions that do this are exported, to build SQL text yourself:

```ts
import { escape, escapeId, formatQuery } from '@tdrz/wysql'

escape("it's") // 'it\'s' (with the quotes)
escapeId('my table') // `my table`
formatQuery('SELECT ? + ?', [1, 2]) // SELECT 1 + 2
```

::: tip NOTE

Strings are escaped for the default `sql_mode` of the server. Do not turn on `NO_BACKSLASH_ESCAPES` when you pass strings as parameters.

:::

### sql

`   .sql<T>``: Promise<Results<T>>`

`.sql<T>(strings: TemplateStringsArray, ...params: any[]): Promise<Results<T>>`

You can also use the `sql` tagged template literal to create queries; the substituted values become query parameters:

```ts
await db.sql`SELECT * FROM test WHERE name = ${'test'}`
// equivalent of db.query('SELECT * FROM test WHERE name = ?', ['test'])
```

### exec

`.exec(query: string, options?: QueryOptions): Promise<Array<Results>>`

Execute one or more statements. _(note that parameters are not supported)_

This is useful for applying database migrations, or running multi-statement SQL that doesn't use parameters.

Returns array of [result objects](#results-t-objects); one for each statement.

##### Example

```ts
await db.exec(`
  CREATE TABLE IF NOT EXISTS test (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name TEXT
  );
  INSERT INTO test (name) VALUES ('test');
  SELECT * FROM test;
`)
// [
//   { rows: [], fields: [], affectedRows: 0, insertId: 0, warnings: 0 },
//   { rows: [], fields: [], affectedRows: 1, insertId: 1, warnings: 0 },
//   {
//     rows: [
//       { id: 1, name: 'test' }
//     ],
//     fields: [
//       { name: 'id', dataTypeID: 3, ... },
//       { name: 'name', dataTypeID: 252, ... },
//     ],
//     affectedRows: 0,
//     warnings: 0
//   }
// ]
```

### transaction

`.transaction<T>(callback: (tx: Transaction) => Promise<T>)`

To start an interactive transaction, pass a callback to the transaction method. It is passed a `Transaction` object which can be used to perform operations within the transaction.

The transaction will be committed when the promise returned from your callback resolves, and automatically rolled back if the promise is rejected.

Other queries on the instance wait until the transaction is done, so use the `tx` object inside the callback, not the instance.

##### `Transaction` objects

- `tx.query<T>(query: string, params?: any[], options?: QueryOptions): Promise<Results<T>>`<br />
  The same as the main [`.query` method](#query).
- `   tx.sql<T>``: Promise<Results<T>>`<br />
  The same as the main [`.sql` template string method](#sql).
- `tx.exec(query: string, options?: QueryOptions): Promise<Array<Results>>`<br />
  The same as the main [`.exec` method](#exec).
- `tx.rollback()`<br />
  Rollback and close the current transaction.
- `tx.closed`<br />
  Whether the transaction was committed or rolled back. Using a closed transaction throws a `TransactionClosedError`.

##### Example

```ts
await db.transaction(async (tx) => {
  await tx.query('INSERT INTO test (name) VALUES (?);', ['test'])
  return await tx.query('SELECT * FROM test;')
})
```

::: tip NOTE

Statements like `CREATE TABLE` cause an [implicit commit](https://dev.mysql.com/doc/refman/9.7/en/implicit-commit.html) in MySQL, so they cannot be rolled back.

:::

### close

`.close(): Promise<void>`

Close the database, ensuring it is shut down cleanly.

The instance also implements `Symbol.asyncDispose`, so it can be closed by an `await using` declaration:

```ts
{
  await using db = await WySQL.create()
  await db.query('SELECT 1')
} // closed here
```

### dumpDataDir

`dumpDataDir(compression?: 'auto' | 'gzip' | 'none'): Promise<File | Blob>`

Dump the MySQL data directory to a Gzipped tarball.

The compression option defaults to `auto`, which compresses, as `gzip` does. Use `none` for a plain tarball.

This can then be used in combination with the [`loadDataDir`](#options) option when starting wysql to load a dumped database from storage.

::: tip NOTE

The data directory dump may not be compatible with other MySQL versions; it is only designed for importing back into wysql.

:::

### runExclusive

`.runExclusive<T>(fn: () => Promise<T>): Promise<T>`

Runs `fn` once all queries made before it are done; queries made after it wait until its promise settles. Calling the query methods of the instance inside `fn` would wait for `fn` itself, so this is for work that has to happen between queries, not for running queries.

## Properties

### ready

`.ready` _`boolean (read only)`_

Whether the database is ready to accept queries.

### closed

`.closed` _`boolean (read only)`_

Whether the database is closed and no longer accepting queries.

### waitReady

`.waitReady` _`Promise<void>`_

Promise that resolves when the database is ready to use, and rejects when the server could not be started.

::: tip NOTE

Query methods will wait for the `waitReady` promise to resolve if called before the database has fully initialised, and so it is not necessary to wait for it explicitly.

:::

### debug

`.debug` _`0 | 1 (read only)`_

The debug level the instance was created with.

## `Results<T>` Objects

Result objects have the following properties:

- `rows: Row<T>[]`<br />
  The rows returned by the query.

- `fields: FieldInfo[]`<br />
  A description of each column returned: its `name`, the MySQL column type as `dataTypeID` (one of the constants in `types`), the `table` and `database` it comes from, and its `length`, `flags`, `decimals` and `charset` as the server reports them.

- `affectedRows: number` <br />
  Count of the rows affected by the query. Note, this is _not_ the count of rows returned, it is the number or rows in the database changed by the query.

- `insertId?: number` <br />
  The `AUTO_INCREMENT` value generated by an `INSERT`, if any.

- `warnings: number` <br />
  The number of warnings the statement produced. `SHOW WARNINGS` lists them.

## `Row<T>` Objects

Rows objects are a key / value mapping for each row returned by the query.

The `.query<T>()` method can take a TypeScript type describing the expected shape of the returned rows.

::: tip NOTE

These types are not validated at run time, the result is only cast to the provided type.

:::

## Values

Column values are converted to JavaScript values by their MySQL type:

| MySQL type                                        | JavaScript value                                        |
| ------------------------------------------------- | ------------------------------------------------------- |
| `TINYINT`, `SMALLINT`, `MEDIUMINT`, `INT`, `YEAR` | `number`                                                |
| `BIGINT`                                          | `number`, or `bigint` outside of the safe integer range |
| `FLOAT`, `DOUBLE`                                 | `number`                                                |
| `DECIMAL`                                         | `string`, to keep its precision                         |
| `DATE`, `TIME`, `DATETIME`, `TIMESTAMP`           | `string`, as the `mysql` client prints them             |
| `CHAR`, `VARCHAR`, `TEXT`, `ENUM`, `SET`          | `string`                                                |
| `BINARY`, `VARBINARY`, `BLOB`, `BIT`, `GEOMETRY`  | `Uint8Array`                                            |
| `JSON`                                            | the parsed JSON document                                |
| `NULL`                                            | `null`                                                  |

The [`parsers`](#options) option replaces the conversion of a type. The server runs in the UTC time zone.

## Errors

When the server reports an error for a statement, the query method rejects with a `SqlError`:

```ts
import { SqlError } from '@tdrz/wysql'

try {
  await db.query('SELECT * FROM missing')
} catch (e) {
  if (e instanceof SqlError) {
    e.code // 1146, the MySQL error number
    e.sqlState // '42S02'
    e.message // "Table 'wysql.missing' doesn't exist"
    e.query // the SQL text that was sent
  }
}
```
