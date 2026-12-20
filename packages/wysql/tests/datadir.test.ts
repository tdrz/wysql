import { describe, it, expect } from 'vitest'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { WySQL } from '../src/index.js'

describe('data directory', () => {
  it('dumps the data directory and starts from the dump', async () => {
    const db = await WySQL.create()
    await db.exec(`
      CREATE TABLE kept (id INT PRIMARY KEY, name TEXT);
      INSERT INTO kept VALUES (1, 'one'), (2, 'two');
    `)
    const dump = await db.dumpDataDir()
    await db.close()
    expect(db.closed).toBe(true)
    expect(dump.size).toBeGreaterThan(100000)

    const db2 = await WySQL.create({ loadDataDir: dump })
    const res = await db2.query('SELECT * FROM kept ORDER BY id')
    expect(res.rows).toEqual([
      { id: 1, name: 'one' },
      { id: 2, name: 'two' },
    ])
    await db2.close()
  })

  it('keeps a database in a directory on disk (Node.js)', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wysql-test-'))
    try {
      const db = await WySQL.create(dir)
      await db.exec(`
        CREATE TABLE kept (id INT PRIMARY KEY);
        INSERT INTO kept VALUES (7);
      `)
      await db.close()
      expect(fs.existsSync(path.join(dir, 'mysql.ibd'))).toBe(true)

      const db2 = await WySQL.create(dir)
      const res = await db2.query('SELECT * FROM kept')
      expect(res.rows).toEqual([{ id: 7 }])
      await db2.close()
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  it('rejects queries after close', async () => {
    const db = await WySQL.create()
    await db.close()
    await expect(db.query('SELECT 1')).rejects.toThrow(/closed/)
  })
})
