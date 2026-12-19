import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distRoot = path.join(projectRoot, 'dist')
const clientRoot = path.join(distRoot, 'client')
const serverRoot = path.join(distRoot, 'server')

await rm(distRoot, { recursive: true, force: true })
await mkdir(clientRoot, { recursive: true })
await mkdir(serverRoot, { recursive: true })

await Promise.all([
  cp(path.join(projectRoot, 'index.html'), path.join(clientRoot, 'index.html')),
  cp(path.join(projectRoot, 'styles.css'), path.join(clientRoot, 'styles.css')),
  cp(path.join(projectRoot, 'src'), path.join(clientRoot, 'src'), { recursive: true }),
])

const worker = `export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const lastSegment = url.pathname.split('/').at(-1) ?? ''
    const needsAppShell = url.pathname === '/' || !lastSegment.includes('.')
    const assetRequest = needsAppShell
      ? new Request(new URL('/index.html', request.url), request)
      : request

    return env.ASSETS.fetch(assetRequest)
  },
}
`

await writeFile(path.join(serverRoot, 'index.js'), worker)

console.log('Built Squidly Mascot Lab into dist/')
