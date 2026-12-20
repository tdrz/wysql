import { defineConfig } from 'vitest/config'

const timeout = Number(process.env.TEST_TIMEOUT) || 60000

export default defineConfig({
  test: {
    name: 'wysql',
    dir: './tests',
    watch: false,
    typecheck: { enabled: true },
    testTimeout: timeout,
    hookTimeout: timeout,
    include: ['**/*.{test,test.web}.{js,ts}'],
    // The server needs a process of its own (it starts worker threads and
    // owns the main thread's Emscripten runtime).
    pool: 'forks',
    server: {
      deps: {
        // Load the Emscripten module natively: its workers import the file.
        external: [/\/release\/mysqld\.js/],
      },
    },
  },
})
