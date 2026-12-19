import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const destination = join(root, 'public/aac/mulberry')
// Row order in the two supplied Mulberry sheets exported from Squidly AAC.
export const mulberrySheets = [
  { file: 'mulberry-sheet-1.png', rows: [
    ['go', 'get', 'move', 'ask', 'want'],
    ['put', 'touch', 'open', 'use', 'into'],
    ['away', 'for', 'on', 'because', 'first'],
    ['then', 'and', 'cave', 'gate', 'home'],
  ] },
  { file: 'mulberry-sheet-2.png', rows: [
    ['light', 'rock', 'crab', 'help', 'shell'],
    ['anchor', 'compass', 'current', 'no', 'sad'],
    ['happy', 'closed', 'is'],
  ] },
]
// Same official grid geometry as the other Squidly AAC sheets; keep the whole rounded rim.
const columns = [[60, 718], [726, 1384], [1392, 2051], [2059, 2717], [2725, 3383]]
const rows = [[60, 608], [617, 1165], [1174, 1722], [1731, 2279]]

if (import.meta.url === `file://${process.argv[1]}`) {
  // Requires ffmpeg and cwebp on PATH. Pass the folder holding both sheets as argv[2].
  const sheets = resolve(process.argv[2] ?? join(root, '../game-assets/aac'))
  const temporary = await mkdtemp(join(tmpdir(), 'squidly-mulberry-cards-'))
  try {
    for (const { file, rows: ids } of mulberrySheets) {
      const source = join(sheets, file), sheet = await readFile(source)
      if (sheet.length < 24 || !sheet.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) || sheet.readUInt32BE(16) !== 3564 || sheet.readUInt32BE(20) !== 2520) {
        throw new Error(`Expected the supplied 3564 × 2520 PNG sheet ${file}. No cards were written.`)
      }
      for (const [rowIndex, row] of ids.entries()) for (const [columnIndex, id] of row.entries()) {
        const [x, right] = columns[columnIndex], [y, bottom] = rows[rowIndex]
        const png = join(temporary, `${id}.png`)
        execFileSync('ffmpeg', ['-v', 'error', '-i', source, '-vf', `crop=${right - x + 1}:${bottom - y + 1}:${x}:${y}:exact=1`, '-frames:v', '1', png])
        execFileSync('cwebp', ['-quiet', '-lossless', '-exact', '-q', '100', png, '-o', join(temporary, `${id}.webp`)])
      }
    }
    // Do not touch the shipped cards unless every conversion has succeeded.
    await mkdir(destination, { recursive: true })
    for (const id of mulberrySheets.flatMap(sheet => sheet.rows.flat())) await copyFile(join(temporary, `${id}.webp`), join(destination, `${id}.webp`))
    console.log(`Wrote ${mulberrySheets.flatMap(sheet => sheet.rows.flat()).length} Mulberry cards to public/aac/mulberry`)
  } finally {
    await rm(temporary, { recursive: true, force: true })
  }
}
