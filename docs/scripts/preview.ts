// Serves the built site (.vitepress/dist) like `vitepress preview`, plus the
// headers that make the pages cross-origin isolated: without them the
// browser does not allow WebAssembly threads and the REPLs cannot start.
import * as http from 'http'
import * as fs from 'fs'
import * as path from 'path'

const root = path.resolve(import.meta.dirname, '../.vitepress/dist')
const port = Number(process.env.PORT ?? 4173)

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
}

function isFile(file: string) {
  return fs.statSync(file, { throwIfNoEntry: false })?.isFile() ?? false
}

/** The file for a URL path: as is, with .html (clean URLs) or its index. */
function resolveFile(urlPath: string): string | undefined {
  const file = path.join(root, path.normalize(urlPath))
  if (!file.startsWith(root)) return undefined
  return [file, file + '.html', path.join(file, 'index.html')].find(isFile)
}

if (!isFile(path.join(root, 'index.html'))) {
  console.error(`${root} is missing: run \`pnpm build\` first`)
  process.exit(1)
}

http
  .createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url!, 'http://x').pathname)
    const file = resolveFile(urlPath)
    const sent = file ?? path.join(root, '404.html')
    res.writeHead(file ? 200 : 404, {
      'Content-Type': TYPES[path.extname(sent)] ?? 'application/octet-stream',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    })
    fs.createReadStream(sent).pipe(res)
  })
  .listen(port, 'localhost', () => {
    console.log(`Built site served at http://localhost:${port}/`)
  })
