import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chapterTwoCardRows } from '../src/card-art.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = resolve(process.argv[2] ?? join(root, '../game-assets/aac/chapter-02-sheet.png'))
const destination = join(root, 'public/aac/chapter-02')
const sheet = await readFile(source)
if (sheet.length < 24 || !sheet.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) || sheet.readUInt32BE(16) !== 3564 || sheet.readUInt32BE(20) !== 2520) {
  throw new Error('Expected the supplied 3564 × 2520 Chapter 2 PNG sheet. No cards were written.')
}
// Requires ffmpeg and cwebp on PATH. This is the exact supplied sheet layout,
// not an automatic detector for other images with the same dimensions.
// Same official grid geometry as Chapter 1; preserve the complete rounded rim.
const columns = [[60, 718], [726, 1384], [1392, 2051], [2059, 2717], [2725, 3383]]
const rows = [[60, 608], [617, 1165], [1174, 1722], [1731, 2279]]
const temporary = await mkdtemp(join(tmpdir(), 'squidly-chapter-two-cards-'))
try {
  for (const [rowIndex, ids] of chapterTwoCardRows.entries()) {
    for (const [columnIndex, id] of ids.entries()) {
      const [x, right] = columns[columnIndex], [y, bottom] = rows[rowIndex]
      const png = join(temporary, `${id}.png`)
      execFileSync('ffmpeg', ['-v', 'error', '-i', source, '-vf', `crop=${right - x + 1}:${bottom - y + 1}:${x}:${y}:exact=1`, '-frames:v', '1', png])
      execFileSync('cwebp', ['-quiet', '-lossless', '-exact', '-q', '100', png, '-o', join(temporary, `${id}.webp`)])
      console.log(`${id}: ${right - x + 1} × ${bottom - y + 1}`)
    }
  }
  // Do not touch the shipped cards unless every conversion has succeeded.
  await mkdir(destination, { recursive: true })
  for (const id of chapterTwoCardRows.flat()) await copyFile(join(temporary, `${id}.webp`), join(destination, `${id}.webp`))
} finally {
  await rm(temporary, { recursive: true, force: true })
}
