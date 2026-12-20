# Bundler Support

wysql loads three files next to its JavaScript: the MySQL server as a WASM module (`mysqld.wasm`), its Emscripten loader (`mysqld.js`), which also starts the threads of the server as module workers, and a data file (`mysqld.data`). Some bundlers require additional configuration to keep that working. In the browser, the page also has to be [cross-origin isolated](#cross-origin-isolation).

:::tip

If you come across any issues with wysql and a specific bundler, please [open an issue](https://github.com/tdrz/wysql/issues/new), we'd also love any contributions to this bundler documentation if you're able to help out.

:::

## Cross-origin isolation

The MySQL server uses threads, and browsers only allow WebAssembly threads on pages that are [cross-origin isolated](https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated). A page is isolated when it is served with these two HTTP headers, from `https` or from `http://localhost`:

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Without them wysql fails to start with an error that says so.

Be aware of what the headers do to the rest of the page: resources from other origins (images, scripts, fonts, iframes) are only loaded when they opt in, with [CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) or a `Cross-Origin-Resource-Policy` header.

The headers have to come from the server that hosts your page, so how to set them depends on your hosting. For development servers see the bundler sections below.

## Vite

When using [Vite](https://vitejs.dev/), make sure to exclude `@tdrz/wysql` from dependency optimization using the `optimizeDeps` option inside `vite.config.js`. For production builds, the workers have to be bundled as ES modules and the build target has to allow top-level `await`. The dev server can send the isolation headers itself:

```js
import { defineConfig } from 'vite'

const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

export default defineConfig({
  optimizeDeps: {
    exclude: ['@tdrz/wysql'],
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'esnext',
  },
  server: { headers: isolationHeaders },
  preview: { headers: isolationHeaders },
})
```

## VitePress

This site is built with [VitePress](https://vitepress.dev). It takes the same `optimizeDeps`, `worker` and `build` settings under the `vite` key of its configuration. Its dev server does not apply `server.headers` to the pages, so a small plugin sets the headers instead:

```ts
import { defineConfig } from 'vitepress'

export default defineConfig({
  vite: {
    plugins: [
      {
        name: 'cross-origin-isolation',
        configureServer(server) {
          server.middlewares.use((_req, res, next) => {
            res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
            res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
            next()
          })
        },
      },
    ],
    optimizeDeps: { exclude: ['@tdrz/wysql'] },
    worker: { format: 'es' },
    build: { target: 'esnext' },
  },
})
```

Load wysql only in the browser, for example in a component imported with `defineClientComponent`, as the pages are rendered in Node.js during the build.
