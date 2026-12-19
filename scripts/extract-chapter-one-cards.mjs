import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = resolve(process.argv[2] ?? join(root, '../game-assets/aac/chapter-01-sheet-large-labels.png'))
const destination = join(root, 'public/aac/chapter-01')
// Requires ffmpeg and cwebp on PATH. Pass a PNG path as argv[2] to override the workspace master.
const sheet = await readFile(source)
if (sheet.length < 24 || !sheet.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) || sheet.readUInt32BE(16) !== 3564 || sheet.readUInt32BE(20) !== 2520) {
  throw new Error('Expected the original 3564 × 2520 Chapter 1 PNG sheet. No cards were written.')
}
// Exact outer bounds in the supplied 3564 × 2520 sheet, including the rounded gold border.
const columns = [[60, 718], [726, 1384], [1392, 2051], [2059, 2717], [2725, 3383]]
const rows = [[60, 608], [617, 1165], [1174, 1722], [1731, 2279]]
const cardIds = [
  ['open-water', 'cave', 'stop', 'go', 'shell'],
  ['anchor', 'get', 'wait', 'light', 'look'],
  ['rock', 'under', 'move', 'touch', 'away'],
  ['home', 'into'],
]
const temporary = await mkdtemp(join(tmpdir(), 'squidly-aac-crops-'))

try {
  await mkdir(destination, { recursive: true })
  for (const [rowIndex, ids] of cardIds.entries()) {
    for (const [columnIndex, id] of ids.entries()) {
      const [x, right] = columns[columnIndex]
      const [y, bottom] = rows[rowIndex]
      const png = join(temporary, `${id}.png`)
      execFileSync('ffmpeg', ['-v', 'error', '-i', source, '-vf', `crop=${right - x + 1}:${bottom - y + 1}:${x}:${y}:exact=1`, '-frames:v', '1', png])
      // Lossless pixels and original alpha keep the artwork and corner antialiasing intact.
      execFileSync('cwebp', ['-quiet', '-lossless', '-exact', '-q', '100', png, '-o', join(destination, `${id}.webp`)])
      console.log(`${id}: ${right - x + 1} × ${bottom - y + 1}`)
    }
  }
} finally {
  await rm(temporary, { recursive: true, force: true })
}
