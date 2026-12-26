import { defineConfig, type Plugin } from 'vitepress'
import { GITHUB_URL, NPM_URL } from '../components/site.ts'

// wysql runs MySQL on WebAssembly threads, which browsers only allow on
// cross-origin isolated pages. This sends the headers for that from the dev
// server, for the pages as well as for the files they load. The built site
// needs them from the server that hosts it (see public/_headers, and
// scripts/preview.ts for `pnpm preview`).
const crossOriginIsolation: Plugin = {
  name: 'cross-origin-isolation',
  configureServer(server) {
    server.middlewares.use((_req, res, next) => {
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
      res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
      next()
    })
  },
}

// https://vitepress.dev/reference/site-config
export default defineConfig({
  lang: 'en',
  title: 'wysql',
  description: 'MySQL in WASM',
  appearance: 'force-dark',
  base: '/',
  cleanUrls: true,
  head: [
    [
      'link',
      {
        rel: 'icon',
        type: 'image/svg+xml',
        href: '/img/brand/icon.svg',
      },
    ],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:url', content: 'https://wysql.com/' }],
    ['meta', { property: 'og:title', content: 'wysql — Embeddable MySQL' }],
    ['meta', { property: 'og:description', content: 'MySQL in WASM' }],
    ['meta', { property: 'og:image', content: 'https://wysql.com/img/brand/icon.png' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
  ],
  themeConfig: {
    // https://vitepress.dev/reference/default-theme-config
    logo: '/img/brand/icon.svg',
    nav: [
      { text: 'Home', link: '/' },
      { text: 'About', link: '/docs/about' },
      { text: 'Docs', link: '/docs/' },
      { text: 'REPL', link: '/repl/' },
      { text: 'GitHub', link: GITHUB_URL },
    ],
    sidebar: [
      {
        text: 'About',
        items: [{ text: 'What is wysql', link: '/docs/about' }],
      },
      {
        text: 'Docs',
        items: [
          { text: 'Getting Started', link: '/docs/' },
          { text: 'wysql API', link: '/docs/api' },
          { text: 'Filesystems', link: '/docs/filesystems' },
          { text: 'Bundler Support', link: '/docs/bundler-support' },
          { text: 'REPL Component', link: '/docs/repl' },
        ],
      },
      {
        text: 'Reference',
        items: [{ text: 'Debugging', link: '/debugging.md' }],
      },
    ],
    socialLinks: [
      { icon: 'github', link: GITHUB_URL },
      // also makes the npm icon available to the home page
      { icon: 'npm', link: NPM_URL },
    ],
    footer: {
      message:
        'Licensed under the <a href="https://www.gnu.org/licenses/old-licenses/gpl-2.0.html">GPL version 2</a>, like MySQL',
    },
    search: {
      provider: 'local',
    },
  },
  vue: {
    template: {
      compilerOptions: {
        isCustomElement: (tag) => tag.startsWith('wysql-'),
      },
    },
  },
  vite: {
    plugins: [crossOriginIsolation],
    optimizeDeps: {
      exclude: ['@tdrz/wysql'],
    },
    // The MySQL server starts its threads as module workers. Their assets
    // are named like those of the pages, so that the 40 MB of mysqld.wasm
    // are written once and not a second time for the workers.
    worker: {
      format: 'es',
      rollupOptions: {
        output: { assetFileNames: 'assets/[name].[hash].[ext]' },
      },
    },
    // ... and uses top-level await; every browser that can run it has both.
    build: { target: 'esnext' },
  },
})
