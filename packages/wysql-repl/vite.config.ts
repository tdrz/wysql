import { resolve } from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import dts from 'vite-plugin-dts'
import libCss from 'vite-plugin-libcss'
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
    libCss(),
    dts({
      include: ['./src/Repl.tsx'],
    }),
  ],
  optimizeDeps: {
    exclude: ['@tdrz/wysql'],
  },
  build: {
    lib: {
      entry: resolve(import.meta.dirname, 'src/Repl.tsx'),
      name: 'WySQLREPL',
      fileName: 'Repl',
      // formats: ["es"],
    },
    sourcemap: true,
    minify: false,
    rollupOptions: {
      external: [
        'react/jsx-runtime',
        ...Object.keys(packageJson.dependencies),
        ...Object.keys(packageJson.peerDependencies),
        ...Object.keys(packageJson.devDependencies),
      ],
    },
  },
})
