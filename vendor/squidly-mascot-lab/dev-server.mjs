import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const port = Number(process.env.PORT ?? 4174)
const types = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
}

createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
    const relative = normalize(pathname).replace(/^[/\\]+/, '') || 'index.html'
    const path = join(root, relative)
    if (!path.startsWith(root)) throw new Error('Path is outside the project')
    const details = await stat(path)
    const finalPath = details.isDirectory() ? join(path, 'index.html') : path
    const contents = await readFile(finalPath)
    response.writeHead(200, {
      'Content-Type': types[extname(finalPath)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
      'Cross-Origin-Resource-Policy': 'same-origin',
    })
    response.end(contents)
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end('Not found')
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Squidly Mascot Lab: http://127.0.0.1:${port}`)
})

