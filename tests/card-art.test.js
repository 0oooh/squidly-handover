import test from 'node:test'
import assert from 'node:assert/strict'
import { stat } from 'node:fs/promises'
import { chapters, cards, taskCards } from '../src/chapter-data.js'
import { chapterTwoCardRows, laterCardRows, officialCardArt } from '../src/card-art.js'

test('Chapter 2 uses its own official images and falls back to Chapter 1 for GO', () => {
  assert.equal(chapterTwoCardRows.flat().length, 19)
  assert.equal(officialCardArt('go', 1), './public/aac/chapter-01/go.webp')
  assert.equal(officialCardArt('anchor', 1), './public/aac/chapter-02/anchor.webp')
  assert.equal(officialCardArt('anchor', 0), './public/aac/chapter-01/anchor.webp')
  assert.equal(officialCardArt('missing', 1), null)
  assert.equal(officialCardArt('shell', 2), './public/aac/chapter-02/shell.webp')
})

test('Chapter 3 reuses matching official cards and takes its new words from the later sheet', async () => {
  const added = new Set(['open', 'compass', 'use'])
  const ids = new Set(chapters[2].board)
  for (const id of ids) {
    const path = officialCardArt(id, 2)
    if (added.has(id)) assert.equal(path, `./public/aac/chapter-03-05/${id}.webp`)
    else {
      assert.equal(path, officialCardArt(id, 1), `${id}: same symbol as preceding chapters`)
      assert.ok((await stat(new URL(`../${path}`, import.meta.url))).size > 1000)
    }
  }
  assert.equal(officialCardArt('light', 2), './public/aac/chapter-01/light.webp')
  assert.equal(officialCardArt('move', 2), './public/aac/chapter-01/move.webp')
  assert.equal(officialCardArt('anchor', 2), './public/aac/chapter-02/anchor.webp')
  assert.equal(officialCardArt('missing', 2), null)
})
test('the later sheet supplies every word first needed in Chapters 3–5, and only from Chapter 3 on', async () => {
  assert.deepEqual(laterCardRows.flat().sort(), ['and', 'because', 'closed', 'compass', 'current', 'first', 'happy', 'is', 'open', 'sad', 'squidly', 'then', 'use'])
  for (const id of laterCardRows.flat()) {
    assert.equal(officialCardArt(id, 1), null, `${id} is not part of earlier chapters`)
    assert.ok((await stat(new URL(`../public/aac/chapter-03-05/${id}.webp`, import.meta.url))).size > 1000, id)
  }
})

test('every choice, answer and mini-game picture in every chapter resolves to a shipped image', async () => {
  for (const chapterIndex of chapters.keys()) {
    for (const challenge of chapters[chapterIndex].challenges) {
      for (const id of taskCards(challenge)) {
        const path = officialCardArt(id, chapterIndex)
        assert.ok(path, `Chapter ${chapterIndex + 1}: ${id}`)
        const file = await stat(new URL(`../${path}`, import.meta.url))
        assert.ok(file.size > 1000)
      }
    }
  }
})

test('fixed chapter boards resolve to shipped AAC art, explicit symbols or scene pictures', async () => {
  for (const [chapterIndex, chapter] of chapters.entries()) {
    for (const id of chapter.board) {
      const path = officialCardArt(id, chapterIndex)
      if (!path) {
        assert.ok(chapterIndex >= 2)
        if (cards[id].story) {
          for (const asset of [cards[id].story.background, cards[id].story.prop].filter(Boolean)) {
            assert.ok((await stat(new URL(`../public/${asset}`, import.meta.url))).size > 1000)
          }
        } else assert.fail(`${id}: no official card and no scene picture`)
      } else assert.ok((await stat(new URL(`../${path}`, import.meta.url))).size > 1000, id)
    }
  }
})
