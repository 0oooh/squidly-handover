import { readFile, stat } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chapters, taskCards } from '../src/chapter-data.js'
import { officialCardArt } from '../src/card-art.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const required = [
  'index.html',
  'styles.css',
  'src/main.js',
  'src/game.js',
  'src/chapter-data.js',
  'src/symbols.js',
  'src/cinematics.js',
  'src/cinematic.css',
  'src/sea-bubbles.js',
  'src/water-refraction.js',
  'src/sea-interactions.css',
  'src/journey-data.js',
  'src/journey-map.js',
  'src/journey-camera.js',
  'src/journey-map.css',
  'src/journey-art.js',
  'src/journey-ecology.js',
  'src/clinical-notes.js',
  'src/clinical-notes.css',
  'ui-preview.css',
  'ui-preview-controls.js',
  'public/crab-guide.webp',
  'public/audio/bubble-pop.mp3',
  'public/cutscene-tunnel.webp',
  'public/deep-sea-cave.png',
  'public/chapter-02-echoing-chamber.png',
  'public/chapter-03-tidal-garden.webp',
  'public/squidly-logo.svg',
  'public/fonts/fredoka-latin.woff2',
  'public/fonts/Fredoka-OFL.txt',
]

for (const path of required) await stat(join(root, path))

// A mini-game task has no choices of its own, but its pictures need art too.
const chapterOneCards = new Set(chapters[0].challenges.flatMap(taskCards))
for (const id of chapterOneCards) await stat(join(root, 'public/aac/chapter-01', `${id}.webp`))
for (const chapterIndex of [0, 1]) {
  for (const id of new Set(chapters[chapterIndex].challenges.flatMap(taskCards))) {
    const path = officialCardArt(id, chapterIndex)
    if (!path) throw new Error(`Missing official art for Chapter ${chapterIndex + 1}: ${id}`)
    await stat(join(root, path))
  }
}

const source = await Promise.all(
  ['index.html', 'styles.css', 'src/main.js', 'src/minigames.js', 'src/arcade-games.js', 'src/minigames.css'].map(path => readFile(join(root, path), 'utf8')),
)
const combined = source.join('\n').toLowerCase()
for (const forbidden of ['webgl', 'three.js', '<canvas']) {
  if (combined.includes(forbidden)) throw new Error(`Unexpected heavy rendering dependency: ${forbidden}`)
}

console.log('Project structure and lightweight-rendering constraints are valid.')
