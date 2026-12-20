// Runs the built package (dist/) in a headless browser.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { chromium, type Browser, type Page } from 'playwright'
import * as path from 'path'
import { serve } from './serve.js'

const packageRoot = path.resolve(import.meta.dirname, '../../..')

describe('web: chromium', () => {
  let server: Awaited<ReturnType<typeof serve>>
  let browser: Browser
  let page: Page

  beforeAll(async () => {
    server = await serve(packageRoot)
    browser = await chromium.launch()
    page = await browser.newPage()
    page.on('console', (msg) => console.log('[browser]', msg.text()))
    page.on('pageerror', (err) => console.error('[browser error]', err))
    await page.goto(`${server.url}/tests/targets/web/blank.html`)
  })

  afterAll(async () => {
    await browser?.close()
    await server?.close()
  })

  it('is cross-origin isolated', async () => {
    expect(await page.evaluate(() => crossOriginIsolated)).toBe(true)
  })

  it('runs queries in the page', async () => {
    // A string, so that vitest does not transform the import().
    const rows = await page.evaluate(`(async () => {
      const { WySQL } = await import('/dist/index.js')
      const db = await WySQL.create()
      await db.exec(\`
        CREATE TABLE test (id INT AUTO_INCREMENT PRIMARY KEY, name TEXT);
        INSERT INTO test (name) VALUES ('one'), ('two');
      \`)
      const res = await db.query('SELECT * FROM test WHERE id > ?', [0])
      await db.close()
      return res.rows
    })()`)
    expect(rows).toEqual([
      { id: 1, name: 'one' },
      { id: 2, name: 'two' },
    ])
  })
})
