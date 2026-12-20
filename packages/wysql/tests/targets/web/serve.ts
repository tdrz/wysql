// A static file server for the browser tests. It sends the headers that
// make a page cross-origin isolated, which WebAssembly threads require.
import * as http from 'http'
import * as fs from 'fs'
import * as path from 'path'

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
  '.map': 'application/json',
}

export async function serve(root: string) {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url!, 'http://x').pathname)
    const file = path.join(root, path.normalize(urlPath))
    if (!file.startsWith(root) || !fs.existsSync(file)) {
      res.writeHead(404).end('not found')
      return
    }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    })
    fs.createReadStream(file).pipe(res)
  })
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve))
  const { port } = server.address() as { port: number }
  return {
    url: `http://localhost:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  }
}
