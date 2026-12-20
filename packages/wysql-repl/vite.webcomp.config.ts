/// <reference types="vite/client" />

import { resolve } from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import dts from 'vite-plugin-dts'
import packageJson from './package.json'

// wysql runs MySQL on WebAssembly threads, which browsers only allow on
// cross-origin isolated pages.
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

export default defineConfig({
  server: { headers: isolationHeaders },
  preview: { headers: isolationHeaders },
  plugins: [
    // @ts-ignore type mismsatch but works?
    react(),
    dts({
      include: ['./src-webcomponent/main.tsx', './src/Repl.tsx'],
    }),
  ],
  optimizeDeps: {
    exclude: ['@tdrz/wysql'],
  },
  define: { 'process.env': {} },
  build: {
    lib: {
      entry: resolve(import.meta.dirname, './src-webcomponent/main.tsx'),
      name: 'WySQLREPL',
      fileName: 'Repl',
      // formats: ["iife", "es"],
      formats: ['es'],
    },
    sourcemap: true,
    minify: 'terser',
    outDir: 'dist-webcomponent',
    rollupOptions: {
      external: [
        ...Object.keys(packageJson.peerDependencies),
        ...Object.keys(packageJson.devDependencies),
      ],
    },
  },
})
