import squidly from './symbol-sets/squidly.json' with { type: 'json' }
import mulberry from './symbol-sets/mulberry.json' with { type: 'json' }
import arasaac from './symbol-sets/arasaac.json' with { type: 'json' }

// Row order in the supplied Chapter 2 AAC sheet. Also used by the crop script.
export const chapterTwoCardRows = [
  ['crab', 'shell', 'ask', 'help', 'for'],
  ['wait', 'look', 'key', 'want', 'no'],
  ['anchor', 'yes', 'touch', 'get', 'pearl'],
  ['on', 'gate', 'under', 'put'],
]
// Row order in the supplied sheet for the words first needed in Chapters 3–5.
export const laterCardRows = [
  ['open', 'use', 'compass', 'sad', 'happy'],
  ['closed', 'because', 'first', 'then', 'squidly'],
  ['current', 'is', 'and'],
]

// Symbol libraries the board can draw its cards from. Each is one JSON file in
// src/symbol-sets/: `cards` maps a card id to an image path or URL, and
// `fromChapter` holds pictures that replace those from that chapter on.
// `style` says whether an image is a whole card with its word printed on it
// ("card") or a picture alone, under which the game writes the word ("symbol").
// To add a library, add its JSON file and list it here.
export const symbolSets = [squidly, mulberry, arasaac]
export const defaultSymbolSet = squidly.id
export const findSymbolSet = id => symbolSets.find(set => set.id === id) ?? squidly

// The picture a library has for a card in a chapter (0-based), or null.
export const cardPicture = (setId, id, chapterIndex) => {
  const set = findSymbolSet(setId)
  let src = set.cards[id] ?? null
  for (const [chapter, cards] of Object.entries(set.fromChapter ?? {})) {
    if (chapterIndex + 1 >= Number(chapter) && cards[id]) src = cards[id]
  }
  return src ? { src, style: set.style } : null
}

export const officialCardArt = (id, chapterIndex) => cardPicture(squidly.id, id, chapterIndex)?.src ?? null
