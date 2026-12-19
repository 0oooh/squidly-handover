import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { cards, chapters } from '../src/chapter-data.js'

const css = await readFile(new URL('../src/aac-board.css', import.meta.url), 'utf8')
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')

test('scene cards reserve natural landscape space plus a nonshrinking sentence area', () => {
  assert.match(css, /\.story-card-picture\s*\{[^}]*flex: none;[^}]*aspect-ratio: 1672 \/ 941/)
  assert.match(css, /\.story-card-scene\s*\{[^}]*object-fit: contain/)
  assert.doesNotMatch(css, /\.story-card-scene\s*\{[^}]*object-fit: cover/)
  assert.match(css, /\.aac-cell\.has-story-art\s*\{[^}]*grid-template-rows: minmax\(0, 1fr\) 40px/)
  assert.match(css, /\.drag-ghost\.has-story-art strong\s*\{[^}]*flex: none;[^}]*min-height: 48px/)
  assert.match(css, /\.message-slot\.has-story-art\s*\{[^}]*min-width: 148px; aspect-ratio: auto/)
  assert.match(css, /\.message-slot\.has-story-art button\s*\{ height: auto; min-height: 0/)
})

test('every card type shares equal columns and one outer aspect ratio', () => {
  assert.match(css, /grid-auto-flow: column/)
  assert.match(css, /grid-auto-columns: minmax\(128px, 1fr\)/)
  assert.match(css, /\.aac-cell:not\(\.has-card-art\)\s*\{[^}]*grid-template-rows: minmax\(0, 1fr\) 40px/)
  assert.doesNotMatch(main, /elements.grid.style.gridTemplateColumns/)
  assert.doesNotMatch(css, /grid-auto-columns: minmax\(min-content/)
  assert.match(css, /\.aac-cell\s*\{[^}]*aspect-ratio: 659 \/ 549/)
  for (const match of css.matchAll(/[^{}]*\.aac-cell(?:\.has-story-art|:not\(\.has-card-art\)|\.has-card-art)\s*\{([^}]*)\}/g)) {
    assert.doesNotMatch(match[1], /(?:aspect-ratio|min-width|min-height|height):/, 'card types must not override the shared outer geometry')
  }
  assert.match(css, /\.message-slots\s*\{[^}]*overflow-x: auto;[^}]*justify-content: safe center/)
  assert.doesNotMatch(css, /\.message-slot\s*\{[^}]*min-width: (44|64)px/)
  for (const chapter of chapters) {
    for (const id of chapter.board) assert.ok(cards[id].label, `${chapter.number}: ${id}`)
  }
})

test('a slot is one board column whether empty or filled, so the row never resizes', async () => {
  // The slot width divides the row by the number of choices every task shows.
  for (const chapter of chapters) for (const task of chapter.challenges) if (task.target) assert.equal(task.cardIds.length, 7, task.id)
  assert.match(css, /--card-width: max\(128px, calc\(\(100cqw - 56px\) \/ 7\)\)/)
  assert.match(css, /\.aac-console\s*\{[^}]*container-type: inline-size/)
  const slot = css.match(/#game \.message-slot\s*\{([^}]*)\}/)[1]
  assert.match(slot, /flex: none;\s*width: var\(--card-width\)/)
  assert.match(slot, /aspect-ratio: 659 \/ 549/)
  // Neither state may bring its own size back.
  for (const [, selector, body] of css.matchAll(/([^{}]*\.message-slot(?:\.is-filled|:not\(\.is-filled\)|\.has-card-art)[^{}]*)\{([^}]*)\}/g)) {
    assert.doesNotMatch(body, /(?:^|[\s;])(?:width|height|min-width|min-height|aspect-ratio|flex):/, selector.trim())
  }
})

test('chosen and choice cards share one frame with concentric corners and one remove mark', () => {
  assert.match(css, /--card-border: 3px/)
  assert.match(css, /--card-radius: 12px/)
  for (const selector of ['\\.message-slot\\.is-filled', '\\.aac-cell']) {
    assert.match(css, new RegExp(`${selector}\\s*\\{[^}]*border: var\\(--card-border\\) solid var\\(--type-colour\\)`))
  }
  assert.match(css, /\.message-slot\s*\{[^}]*border-radius: var\(--card-radius\)/)
  assert.match(css, /\.aac-cell\s*\{[^}]*border-radius: var\(--card-radius\)/)
  assert.match(css, /\.message-slot button\s*\{[^}]*border-radius: calc\(var\(--card-radius\) - var\(--card-border\)\)/)
  // The supplied art's own gold frame is cropped away under both, identically.
  assert.match(css, /\.message-slot \.aac-card-art,\s*#game #aac-grid\.fixed-aac-board \.aac-card-art\s*\{[^}]*transform: scale\(1\.055\)/)
  // Every chosen card shows the mark, whatever its artwork; the card itself is the target.
  assert.match(css, /#game \.message-slot \.remove-hint\s*\{[^}]*display: grid;[^}]*pointer-events: none/)
  assert.match(main, /\$\{cardMarkup\(card\)\}<span class="remove-hint">×<\/span><\/button>/)
})

test('the slots sit on the board centre line with two buttons either side', async () => {
  const row = css.match(/#game \.message-row\s*\{([^}]*)\}/)[1]
  const columns = row.match(/grid-template-columns: (.*);/)[1].match(/minmax\([^)]*\)/g)
  assert.equal(columns.length, 3)
  assert.equal(columns[0], columns[2], 'equal side tracks centre the slots themselves')
  assert.match(css, /\.message-tools button\s*\{[^}]*--tool-size: max\(56px, min\(calc\(\(100cqw - 12px\) \/ 2\), var\(--tool-cap, 70cqh\)\)\)/)
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.doesNotMatch(html + main + css, /aac-legend/)
})

test('selected scene cards carry their layout into touch drag previews', () => {
  const message = main.slice(main.indexOf('const renderMessage ='), main.indexOf('const renderGrid ='))
  assert.match(message, /button.classList.toggle\('has-story-art', Boolean\(card.story\)\)/)
  assert.match(css, /\.drag-ghost\.has-story-art\s*\{[^}]*display: flex; flex-direction: column/)
  assert.match(css, /\.drag-ghost\.has-story-art\s*\{ border: 0 !important; outline:/)
})

test('placing a card animates that card only, never the ones already in place', () => {
  const message = main.slice(main.indexOf('const renderMessage ='), main.indexOf('const renderGrid ='))
  assert.match(message, /item\.classList\.toggle\('is-new', cardId !== previousCards\[index\]\)/)
  // A wrong answer still shakes every wrong card.
  assert.match(css, /#game \.message-slot\.is-filled:not\(\.is-new, \.is-wrong\) \{ animation: none; \}/)
})

test('rerendering a selected or removed card does not reset horizontal browsing', () => {
  assert.match(main, /const scrollLeft = elements.messageSlots.scrollLeft/)
  assert.match(main, /elements.messageSlots.scrollLeft = scrollLeft/)
  assert.match(main, /const scrollLeft = elements.grid.scrollLeft/)
  assert.match(main, /elements.grid.scrollLeft = scrollLeft/)
  assert.match(main, /right > slots.scrollLeft \+ slots.clientWidth/)
  assert.match(main, /slots.scrollLeft = right - slots.clientWidth/)
})
