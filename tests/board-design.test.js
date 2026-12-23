import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

test('the board is always the scroll, with no design to choose and none remembered', async () => {
  const [css, ui, html, main] = await Promise.all(['src/aac-board.css', 'ui-preview-controls.js', 'index.html', 'src/main.js'].map(read))
  for (const source of [css, ui, html, main]) assert.doesNotMatch(source, /data-design|board-design|aac-map-paper/)
  // The paper is drawn behind the cards and never takes a press meant for them.
  assert.match(css, /#game \.aac-console::before\s*\{[^}]*z-index: -1;[^}]*pointer-events: none;/)
  // The scene behind the board stays as bright as it is.
  assert.match(css, /#game \.message-hud\s*\{[^}]*background: none/)
  assert.doesNotMatch(css, /backdrop-filter/)
})

test('the scroll keeps its drawn rolls and curls at any size and stays clear of the cards', async () => {
  const css = await read('src/aac-board.css')
  const scroll = css.match(/#game \.aac-console::before\s*\{([^}]*)\}/)[1]
  // Nine-slice: corners and rolls are drawn at one scale; only plain paper between them stretches.
  const slices = scroll.match(/border-image: url\('\.\.\/public\/aac-parchment-v1\.webp'\) (\d+) (\d+) (\d+) (\d+) fill stretch/).slice(1).map(Number)
  const widths = [...scroll.match(/border-width: (.*);/)[1].matchAll(/calc\((\d+)px \* var\(--s\)\)/g)].map(match => Number(match[1]))
  assert.deepEqual(widths, slices, 'every slice scales by the same factor')
  assert.match(css, /@media \(max-width: 1180px\)\s*\{[^@]*#game \.aac-console\s*\{ width: min\(1640px, 100%\)/,
    'tablets keep the full board width so seven cards still fit')
  // The ends sit outside the paper body, which lines up with the board's edge.
  assert.match(scroll, /inset: calc\(7px - 55px \* var\(--s\)\) calc\(7px - 85px \* var\(--s\)\) calc\(7px - 48px \* var\(--s\)\) calc\(7px - 96px \* var\(--s\)\)/)
  assert.doesNotMatch(scroll, /padding:|grid-|\.aac-cell/)
})
