import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { WySQL, SqlError, types } from '../src/index.js'

describe('basic', () => {
  let db: WySQL

  beforeAll(async () => {
    db = await WySQL.create()
  })

  afterAll(async () => {
    await db.close()
  })

  it('answers a query', async () => {
    const res = await db.query<{ one: number; version: string }>(
      'SELECT 1 AS one, version() AS version',
    )
    expect(res.rows).toEqual([
      { one: 1, version: expect.stringMatching(/^9\./) },
    ])
    expect(res.fields.map((f) => f.name)).toEqual(['one', 'version'])
    expect(res.fields[0].dataTypeID).toBe(types.LONGLONG)
  })

  it('starts in the default database', async () => {
    const res = await db.query('SELECT database() AS db')
    expect(res.rows).toEqual([{ db: 'wysql' }])
  })

  it('creates a table, inserts and selects', async () => {
    await db.query(`
      CREATE TABLE test (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100)
      )
    `)
    const ins = await db.query('INSERT INTO test (name) VALUES (?), (?)', [
      'first',
      "it's",
    ])
    expect(ins.affectedRows).toBe(2)
    expect(ins.insertId).toBe(1)

    const res = await db.query('SELECT * FROM test ORDER BY id')
    expect(res.rows).toEqual([
      { id: 1, name: 'first' },
      { id: 2, name: "it's" },
    ])
    expect(res.affectedRows).toBe(0)

    const upd = await db.query('UPDATE test SET name = ? WHERE id = ?', [
      'second',
      2,
    ])
    expect(upd.affectedRows).toBe(1)
  })

  it('returns rows as arrays with rowMode array', async () => {
    const res = await db.query('SELECT id, name FROM test ORDER BY id', [], {
      rowMode: 'array',
    })
    expect(res.rows).toEqual([
      [1, 'first'],
      [2, 'second'],
    ])
  })

  it('supports the sql template tag', async () => {
    const res = await db.sql`SELECT name FROM test WHERE id = ${1}`
    expect(res.rows).toEqual([{ name: 'first' }])
  })

  it('runs several statements with exec', async () => {
    const results = await db.exec(`
      CREATE TABLE multi (a INT);
      INSERT INTO multi VALUES (1), (2), (3);
      SELECT SUM(a) AS total FROM multi;
    `)
    expect(results).toHaveLength(3)
    expect(results[1].affectedRows).toBe(3)
    expect(results[2].rows).toEqual([{ total: '6' }])
  })

  it('converts column types', async () => {
    await db.exec(`
      CREATE TABLE typed (
        i INT, big BIGINT UNSIGNED, d DECIMAL(10,2), f DOUBLE,
        s TEXT, b BLOB, j JSON, dt DATETIME, day DATE, flag BOOLEAN, n INT
      )
    `)
    await db.query('INSERT INTO typed VALUES (?,?,?,?,?,?,?,?,?,?,?)', [
      -5,
      18446744073709551615n,
      '12.50',
      1.5,
      'héllo ✓',
      new Uint8Array([0, 1, 254, 255]),
      { a: [1, 2], b: 'x' },
      '2024-01-02 03:04:05',
      '2024-01-02',
      true,
      null,
    ])
    const res = await db.query('SELECT * FROM typed')
    expect(res.rows).toEqual([
      {
        i: -5,
        big: 18446744073709551615n,
        d: '12.50',
        f: 1.5,
        s: 'héllo ✓',
        b: new Uint8Array([0, 1, 254, 255]),
        j: { a: [1, 2], b: 'x' },
        dt: '2024-01-02 03:04:05',
        day: '2024-01-02',
        flag: 1,
        n: null,
      },
    ])
  })

  it('applies custom parsers', async () => {
    const res = await db.query('SELECT d FROM typed', [], {
      parsers: { [types.NEWDECIMAL]: (v) => Number(v) },
    })
    expect(res.rows).toEqual([{ d: 12.5 }])
  })

  it('throws SqlError with the MySQL error code', async () => {
    const err = await db.query('SELECT * FROM missing').catch((e) => e)
    expect(err).toBeInstanceOf(SqlError)
    expect(err.code).toBe(1146)
    expect(err.sqlState).toBe('42S02')
    expect(err.message).toMatch(/missing/)
    // the session is still usable
    expect((await db.query('SELECT 2 AS two')).rows).toEqual([{ two: 2 }])
  })

  it('commits a transaction', async () => {
    await db.transaction(async (tx) => {
      await tx.query('INSERT INTO test (name) VALUES (?)', ['in tx'])
      const res = await tx.query('SELECT COUNT(*) AS n FROM test')
      expect(res.rows).toEqual([{ n: 3 }])
    })
    const res = await db.query('SELECT COUNT(*) AS n FROM test')
    expect(res.rows).toEqual([{ n: 3 }])
  })

  it('rolls a transaction back on error or on request', async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.query('INSERT INTO test (name) VALUES (?)', ['lost'])
        throw new Error('boom')
      }),
    ).rejects.toThrow('boom')

    await db.transaction(async (tx) => {
      await tx.query('INSERT INTO test (name) VALUES (?)', ['lost too'])
      await tx.rollback()
      expect(tx.closed).toBe(true)
    })

    const res = await db.query('SELECT COUNT(*) AS n FROM test')
    expect(res.rows).toEqual([{ n: 3 }])
  })

  it('keeps session state between queries', async () => {
    await db.query('SET @x = 41')
    const res = await db.query('SELECT @x + 1 AS answer')
    expect(res.rows).toEqual([{ answer: 42 }])
  })
})
