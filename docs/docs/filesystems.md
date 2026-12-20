# Filesystems

The MySQL server inside wysql works on a virtual file system. Where its data directory lives decides whether the database outlives the instance.

There are two options at the current time: in memory, on all platforms, and a directory on disk in Node.js. There is no persistent filesystem for the browser yet; there you can [save and restore](#saving-and-restoring-a-database) the database yourself.

## In-memory FS

The in-memory FS is the default when starting wysql, and it is available on all platforms. All files are kept in memory and there is no persistence, other than calling [`db.dumpDataDir()`](./api.md#dumpdatadir) and then using the [`loadDataDir`](./api.md#options) option at start.

To use the in-memory FS you can use one of these methods:

- Don't provide a `dataDir` option
  ```ts
  const db = new WySQL()
  ```
- Set the `dataDir` to `memory://`
  ```ts
  const db = new WySQL('memory://')
  ```

### Platform Support

| Node | Chrome | Firefox | Safari |
| ---- | ------ | ------- | ------ |
| ✓    | ✓      | ✓       |        |

## Node FS

The Node FS keeps the data directory in a directory of the Node.js file system.

To use the Node FS set the `dataDir` to a directory on your filesystem, as a path or as a `file://` URL:

```ts
const db = new WySQL('./path/to/datadir/')
```

The directory is created if it is missing. An empty directory gets a new database; otherwise the server starts from what is there. Only one instance can use a directory at a time, and you should [close](./api.md#close) the instance to shut the server down cleanly.

### Platform Support

| Node | Chrome | Firefox | Safari |
| ---- | ------ | ------- | ------ |
| ✓    |        |         |        |

## Saving and restoring a database

[`dumpDataDir()`](./api.md#dumpdatadir) returns the data directory as a tarball, a `File` or `Blob`, and the [`loadDataDir`](./api.md#options) option starts an instance from one. This works on all platforms and for both filesystems:

```ts
const dump = await db.dumpDataDir()
await db.close()

// later, or somewhere else
const db2 = await WySQL.create({ loadDataDir: dump })
```

In the browser you can keep the dump wherever a `Blob` can go, for example in [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API), in the [Origin Private Filesystem](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system), or as a download.

`loadDataDir` can be combined with a `dataDir` on disk, as long as that directory is empty.

### Skipping the initialization

Creating a new database takes most of the startup time. An instance started from a dump skips it, which helps when you start many fresh databases, for example one for each test:

```ts
import { beforeAll, beforeEach, afterEach } from 'vitest'
import { WySQL } from '@tdrz/wysql'

let emptyDatabase: Blob
let db: WySQL

beforeAll(async () => {
  const first = await WySQL.create()
  emptyDatabase = await first.dumpDataDir()
  await first.close()
})

beforeEach(async () => {
  db = await WySQL.create({ loadDataDir: emptyDatabase })
})

afterEach(async () => {
  await db.close()
})
```
