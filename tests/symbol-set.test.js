import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { cardPicture, findSymbolSet, symbolSets } from '../src/card-art.js'
import { createSymbolSetChoice, readSymbolSet, SYMBOL_SET_KEY, symbolSetCoverage } from '../src/symbol-set.js'

const memory = initial => {
  const saved = new Map(initial)
  return { saved, getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) }
}

test('every library is one JSON file in the same shape, and all of them are listed', async () => {
  const files = (await readdir(new URL('../src/symbol-sets/', import.meta.url))).filter(name => name.endsWith('.json'))
  assert.deepEqual(files.map(name => name.replace('.json', '')).sort(), symbolSets.map(set => set.id).sort())
  for (const set of symbolSets) {
    assert.ok(set.name && set.about, set.id)
    assert.ok(['card', 'symbol'].includes(set.style), `${set.id}: style`)
    for (const cards of [set.cards, ...Object.values(set.fromChapter ?? {})]) {
      for (const [id, src] of Object.entries(cards)) assert.match(src, /^(\.\/public\/|https:\/\/)/, `${set.id}.${id}`)
    }
  }
  assert.equal(new Set(symbolSets.map(set => set.id)).size, symbolSets.length)
})

test('a library answers per card and chapter, with later chapters able to swap a picture', () => {
  assert.deepEqual(cardPicture('squidly', 'anchor', 0), { src: './public/aac/chapter-01/anchor.webp', style: 'card' })
  assert.deepEqual(cardPicture('squidly', 'anchor', 1), { src: './public/aac/chapter-02/anchor.webp', style: 'card' })
  assert.equal(cardPicture('squidly', 'because', 1), null)
  assert.equal(cardPicture('arasaac', 'go', 0), null, 'nothing is borrowed from another library')
  assert.equal(findSymbolSet('unknown').id, 'squidly')
  for (const id of ['squidly', 'mulberry']) assert.deepEqual(symbolSetCoverage(id), { covered: 34, total: 34 }, id)
  assert.equal(symbolSetCoverage('arasaac').covered, 0)
  assert.deepEqual(cardPicture('mulberry', 'squidly', 4), { src: './public/aac/mulberry/squidly.webp', style: 'card' })
})

test('the chosen library persists; empty or unknown ones fall back without breaking the board', () => {
  assert.equal(readSymbolSet(memory()), 'squidly')
  assert.equal(readSymbolSet(memory([[SYMBOL_SET_KEY, 'arasaac']])), 'squidly', 'no pictures yet, so not selectable')
  assert.equal(readSymbolSet({ getItem() { throw Error('blocked') } }), 'squidly')
  const storage = memory(), choice = createSymbolSetChoice(storage), heard = []
  choice.subscribe(id => heard.push(id))
  assert.equal(choice.set('arasaac'), 'squidly', 'a library without pictures cannot be chosen')
  assert.equal(choice.set('squidly'), 'squidly')
  assert.deepEqual(heard, [], 'nothing changed, nothing redrawn')
  assert.equal(choice.set('mulberry'), 'mulberry')
  assert.deepEqual(heard, ['mulberry'])
  assert.equal(storage.saved.get(SYMBOL_SET_KEY), 'mulberry')
  assert.equal(readSymbolSet(storage), 'mulberry')
})

test('the board draws from the chosen library and redraws in place when it changes', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(main, /const picture = card => cardPicture\(symbolSet\.value, card\.id, challenges\[state\.challengeIndex\]\.chapterIndex\)/)
  assert.match(main, /const cardArt = card => picture\(card\)\?\.style === 'card' \? picture\(card\)\.src : null/)
  assert.match(main, /class="aac-symbol-art"/)
  const redraw = main.slice(main.indexOf('symbolSet.subscribe('), main.indexOf('const renderChallenge ='))
  assert.match(redraw, /renderMessage\(/)
  assert.match(redraw, /renderGrid\(\)/)
  assert.doesNotMatch(redraw, /createChapterState|renderChallenge\(/, 'the message and progress are kept')
  const ui = await readFile(new URL('../ui-preview-controls.js', import.meta.url), 'utf8')
  assert.match(ui, /<legend>Symbol library<\/legend>/)
  assert.match(ui, /symbolSets\.map\(set =>/)
  assert.match(ui, /symbolSet\.set\(input\.value\)/)
})

test('every Mulberry card ships, including the Squidly card drawn to match the sheet', async () => {
  const { stat } = await import('node:fs/promises')
  for (const src of Object.values(findSymbolSet('mulberry').cards)) assert.ok((await stat(new URL(`../${src}`, import.meta.url))).size > 1000, src)
})
