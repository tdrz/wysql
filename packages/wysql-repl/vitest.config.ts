import { defineConfig } from 'vitest/config'

const timeout = Number(process.env.TEST_TIMEOUT) || 120000

export default defineConfig({
  test: {
    name: 'wysql-repl',
    dir: './tests',
    watch: false,
    testTimeout: timeout,
    hookTimeout: timeout,
  },
})
