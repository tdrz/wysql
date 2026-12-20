// Drives the REPL of the dev page (index.html) in a headless browser.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { chromium, type Browser, type Page } from 'playwright'
import { createServer, type ViteDevServer } from 'vite'
import * as path from 'path'

const packageRoot = path.resolve(import.meta.dirname, '..')

describe('repl', () => {
  let vite: ViteDevServer
  let browser: Browser
  let page: Page

  async function run(sql: string) {
    await page.locator('.cm-content').click()
    await page.keyboard.insertText(sql)
    await page.keyboard.press('Enter')
  }

  beforeAll(async () => {
    vite = await createServer({
      root: packageRoot,
      configFile: path.join(packageRoot, 'vite.config.ts'),
      server: { port: 0, host: 'localhost' },
      logLevel: 'error',
    })
    await vite.listen()
    const { port } = vite.httpServer!.address() as { port: number }
    browser = await chromium.launch()
    page = await browser.newPage()
    page.on('pageerror', (err) => console.error('[browser error]', err))
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.error('[browser]', msg.text())
    })
    await page.goto(`http://localhost:${port}/`)
    // the input becomes editable once the server is ready
    await page.locator('.cm-content[contenteditable="true"]').waitFor()
  })

  afterAll(async () => {
    await browser?.close()
    await vite?.close()
  })

  it('shows the result of a query as a table', async () => {
    await run('SELECT 1 + 1 AS two, version() AS version')
    const table = page.locator('.WySQLRepl-table').last()
    await table.waitFor()
    expect(await table.locator('th').allTextContents()).toEqual([
      'two',
      'version',
    ])
    const cells = await table.locator('td').allTextContents()
    expect(cells[0]).toBe('2')
    expect(cells[1]).toMatch(/^9\./)
  })

  it('keeps tables between queries and shows errors', async () => {
    await run(
      "CREATE TABLE t (id INT PRIMARY KEY, name TEXT); INSERT INTO t VALUES (1, 'x')",
    )
    await run('SELECT * FROM t')
    const table = page.locator('.WySQLRepl-table').last()
    await expect
      .poll(() => table.locator('td').allTextContents())
      .toEqual(['1', 'x'])

    await run('SELECT * FROM missing')
    const error = page.locator('.WySQLRepl-error').last()
    await error.waitFor()
    expect(await error.textContent()).toMatch(/missing/)
  })
})
