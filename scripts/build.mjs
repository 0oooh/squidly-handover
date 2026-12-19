import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const mascotRoot = resolve(projectRoot, 'vendor/squidly-mascot-lab/src')
const distRoot = join(projectRoot, 'dist')

await rm(distRoot, { recursive: true, force: true })
await mkdir(distRoot, { recursive: true })

await Promise.all([
  // Publish the approved presentation at /; its iframe runs the unchanged game.
  cp(join(projectRoot, 'index.html'), join(distRoot, 'game.html')),
  cp(join(projectRoot, 'ui-preview.css'), join(distRoot, 'ui-preview.css')),
  cp(join(projectRoot, 'ui-preview-controls.js'), join(distRoot, 'ui-preview-controls.js')),
  cp(join(projectRoot, 'styles.css'), join(distRoot, 'styles.css')),
  cp(join(projectRoot, 'src'), join(distRoot, 'src'), { recursive: true }),
  cp(join(projectRoot, 'public'), join(distRoot, 'public'), { recursive: true }),
  cp(mascotRoot, join(distRoot, 'mascot'), { recursive: true }),
  cp(join(projectRoot, 'node_modules/open-mascot/src'), join(distRoot, 'node_modules/open-mascot/src'), { recursive: true }),
  cp(join(projectRoot, 'node_modules/open-mascot/LICENSE'), join(distRoot, 'node_modules/open-mascot/LICENSE')),
])

const presentation = (await readFile(join(projectRoot, 'ui-preview.html'), 'utf8'))
  .replace('<title>Squidly — UI preview</title>', '<title>Squidly — Guide Me Home</title>')
  .replace('title="Squidly game — proposed UI"', 'title="Squidly — Guide Me Home"')
  .replace("frame.src = './index.html'", "frame.src = './game.html'")
await Promise.all([
  writeFile(join(distRoot, 'index.html'), presentation),
  writeFile(join(distRoot, 'ui-preview.html'), presentation),
])

console.log('Built Guide Me Home prototype into dist/')
