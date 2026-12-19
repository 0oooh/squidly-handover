import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { attachBoardDesign, readBoardDesign, BOARD_DESIGN_KEY } from '../src/board-design.js'

const setup = storage => {
  const inputs = ['glass', 'map', 'scroll'].map(value => ({ value, checked: false, addEventListener(_, fn) { this.change = fn } }))
  const contents = {}, board = { dataset: {}, children: contents, scrollLeft: 51 }
  const control = attachBoardDesign(board, { querySelectorAll: () => inputs }, storage)
  return { inputs, board, control, contents }
}

test('board defaults to glass and changes only its surface, retaining content and scroll', () => {
  const saved = new Map(), storage = { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) }
  const { board, control, inputs, contents } = setup(storage)
  assert.equal(control.value, 'glass')
  assert.deepEqual(inputs.map(input => input.checked), [true, false, false])
  inputs[1].checked = true; inputs[1].change()
  assert.equal(board.dataset.design, 'map')
  assert.equal(saved.get(BOARD_DESIGN_KEY), 'map')
  assert.equal(board.children, contents)
  assert.equal(board.scrollLeft, 51)
  assert.equal(setup(storage).board.dataset.design, 'map')
  inputs[2].checked = true; inputs[2].change()
  assert.equal(board.dataset.design, 'scroll')
  assert.equal(readBoardDesign(storage), 'scroll')
  assert.equal(setup(storage).board.dataset.design, 'scroll')
  control.set('glass')
  assert.equal(readBoardDesign(storage), 'glass')
  assert.deepEqual(inputs.map(input => input.checked), [true, false, false])
})

test('unknown or unavailable preferences safely fall back and session switching still works', () => {
  for (const storage of [null, { getItem: () => 'old-paper' }, { getItem() { throw Error('blocked') }, setItem() { throw Error('blocked') } }]) {
    const { control, board } = setup(storage)
    assert.equal(readBoardDesign(storage), 'glass')
    assert.equal(control.set('invalid'), 'glass')
    assert.equal(control.set('map'), 'map')
    assert.equal(board.dataset.design, 'map')
    assert.equal(control.set('map'), 'map')
  }
})

test('both designs are ordinary menu options; map art never overrides card dimensions or hint colours', async () => {
  const ui = await readFile(new URL('../ui-preview-controls.js', import.meta.url), 'utf8')
  assert.match(ui, /<legend>AAC board design<\/legend>/)
  for (const design of ['glass', 'map', 'scroll']) assert.ok(ui.includes(`name="board-design" value="${design}"`))
  assert.match(ui, /attachBoardDesign\(document.querySelector\('\.aac-console'\), panel\)/)
  assert.doesNotMatch(ui, /attachBoardArtToggle/)
  const css = await readFile(new URL('../src/aac-board.css', import.meta.url), 'utf8')
  const theme = css.slice(css.indexOf('/* The map is'), css.indexOf('/* Keep progress/error'))
  assert.doesNotMatch(theme, /grid-template|grid-auto|\.aac-cell|padding:/)
  assert.match(theme, /pointer-events: none/)
  assert.match(css, /aac-console \.message-slot.has-category-hint:not\(\.is-filled\)[^}]*border-color: var\(--hint-colour\)/)
  const svg = await readFile(new URL('../public/aac-map-paper.svg', import.meta.url), 'utf8')
  assert.match(svg, /<svg/)
  assert.doesNotMatch(svg, /<image|<script|<text|https?:\/\/(?!www.w3.org)/)
})

test('the paper is one sheet generated for the board size, never stretched, tiled or joined', async () => {
  const css = await readFile(new URL('../src/aac-board.css', import.meta.url), 'utf8')
  const theme = css.slice(css.indexOf('/* The map is'), css.indexOf('/* Keep progress/error'))
  // A single background layer fills the box; no separate roll or edge pieces to line up.
  const paper = theme.match(/\[data-design="map"\]::before\s*\{([^}]*)\}/)[1]
  assert.equal(paper.match(/url\(/g).length, 1)
  assert.match(paper, /url\('\.\.\/public\/aac-map-paper\.svg'\) 0 0 \/ 100% 100% no-repeat/)
  assert.doesNotMatch(theme, /::after|aac-map-roll/)
  const svg = await readFile(new URL('../public/aac-map-paper.svg', import.meta.url), 'utf8')
  // No viewBox: lengths are pixels and percentages of the box, so nothing scales with it.
  assert.doesNotMatch(svg.replace(/<!--[\s\S]*?-->/g, ''), /viewBox|preserveAspectRatio|<pattern/)
  assert.match(svg, /<svg[^>]*width="100%" height="100%"/)
  assert.match(svg, /filterUnits="userSpaceOnUse"/)
  assert.match(svg, /<feTurbulence[\s\S]*<feDisplacementMap/)
  await assert.rejects(readFile(new URL('../public/aac-map-roll.svg', import.meta.url)))
})

test('the scroll keeps its drawn rolls and curls at any size and stays clear of the cards', async () => {
  const css = await readFile(new URL('../src/aac-board.css', import.meta.url), 'utf8')
  const scroll = css.match(/\[data-design="scroll"\]::before\s*\{([^}]*)\}/)[1]
  // Nine-slice: corners and rolls are drawn at one scale; only plain paper between them stretches.
  const slices = scroll.match(/border-image: url\('\.\.\/public\/aac-parchment-v1\.webp'\) (\d+) (\d+) (\d+) (\d+) fill stretch/).slice(1).map(Number)
  const widths = [...scroll.match(/border-width: (.*);/)[1].matchAll(/calc\((\d+)px \* var\(--s\)\)/g)].map(match => Number(match[1]))
  assert.deepEqual(widths, slices, 'every slice scales by the same factor')
  assert.match(css, /@media \(max-width: 1180px\)\s*\{[^@]*\[data-design="scroll"\]\s*\{ width: min\(1640px, 100%\)/,
    'tablets keep the full board width so seven cards still fit')
  // The ends sit outside the paper body, which lines up with the board's edge.
  assert.match(scroll, /inset: calc\(6px - 55px \* var\(--s\)\) calc\(6px - 85px \* var\(--s\)\) calc\(6px - 48px \* var\(--s\)\) calc\(6px - 96px \* var\(--s\)\)/)
  assert.doesNotMatch(scroll, /padding:|grid-|\.aac-cell/)
  const ui = await readFile(new URL('../ui-preview.css', import.meta.url), 'utf8')
  assert.match(ui, /\.board-swatch-scroll \{ background: url\('\.\/public\/aac-parchment-v1\.webp'\)/)
})
