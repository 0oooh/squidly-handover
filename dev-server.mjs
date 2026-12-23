import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { dirname, extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = dirname(fileURLToPath(import.meta.url))
const mascotRoot = resolve(projectRoot, 'vendor/squidly-mascot-lab/src')
const port = Number(process.env.PORT ?? 4182)
const types = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
}

const inside = (root, path) => path === root || path.startsWith(`${root}${sep}`)

createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
    if (pathname.split('/').some(part => part.startsWith('.'))) throw new Error('Hidden path')
    const usesMascotRuntime = pathname.startsWith('/mascot/')
    const root = usesMascotRuntime ? mascotRoot : projectRoot
    const relative = usesMascotRuntime
      ? pathname.slice('/mascot/'.length)
      : normalize(pathname).replace(/^[/\\]+/, '') || 'index.html'
    const requestedPath = resolve(root, relative)
    if (!inside(root, requestedPath)) throw new Error('Path is outside the project')
    const details = await stat(requestedPath)
    const finalPath = details.isDirectory() ? join(requestedPath, 'index.html') : requestedPath
    const contents = await readFile(finalPath)
    response.writeHead(200, {
      'Content-Type': types[extname(finalPath)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    })
    response.end(contents)
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end('Not found')
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Squidly — Guide Me Home: http://127.0.0.1:${port}`)
})
