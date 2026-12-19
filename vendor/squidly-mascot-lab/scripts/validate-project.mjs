import { readFile, readdir } from 'node:fs/promises'
import { extname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const required = [
  'index.html',
  'styles.css',
  'src/app.js',
  'src/model.js',
  'src/motion.js',
  'src/renderer.js',
  'src/runtime.js',
  'LICENSE.md',
]

const walk = async directory => {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue
    const path = join(directory, entry.name)
    if (entry.isDirectory()) files.push(...(await walk(path)))
    else files.push(path)
  }
  return files
}

const problems = []
for (const file of required) {
  try {
    await readFile(join(root, file))
  } catch {
    problems.push(`Missing required file: ${file}`)
  }
}

const sourceFiles = (await walk(join(root, 'src'))).filter(file => extname(file) === '.js')
for (const file of sourceFiles) {
  const source = await readFile(file, 'utf8')
  const label = relative(root, file)
  if (/bible-strong|avatar-lab|agpl/i.test(source)) {
    problems.push(`${label} contains a reference-project identifier`)
  }
  const header = []
  for (const line of source.split('\n')) {
    if (/^(?:const|let|class|function|export)\b/.test(line)) break
    header.push(line)
  }
  for (const match of header.join('\n').matchAll(/(?:from\s+|^import\s*)['"]([^'"]+)['"]/gm)) {
    if (!match[1].startsWith('./') && !match[1].startsWith('../')) {
      problems.push(`${label} has a non-local source dependency: ${match[1]}`)
    }
  }
}

if (problems.length) {
  console.error(problems.join('\n'))
  process.exitCode = 1
} else {
  console.log(`Project boundary check passed (${sourceFiles.length} source modules).`)
}
