import { defineConfig } from 'tsup'

const entryPoints = ['src/index.ts']

const minify = process.env.DEBUG === 'true' ? false : true

export default defineConfig([
  {
    entry: entryPoints,
    sourcemap: true,
    dts: {
      entry: entryPoints,
      resolve: true,
    },
    clean: true,
    // The Emscripten module is copied next to the bundle as is (see
    // scripts/bundle-wasm.ts): its pthread workers load that same file.
    external: ['../release/mysqld.js'],
    minify: minify,
    // The package is ESM only: mysqld.js is an ES module that starts its
    // threads as module workers.
    format: ['esm'],
  },
])
