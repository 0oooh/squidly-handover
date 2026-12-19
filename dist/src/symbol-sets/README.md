# Symbol libraries

Each library the AAC board can draw its cards from is one JSON file here, listed
in `src/card-art.js`. The ☰ menu shows every listed library under
**Symbol library** and enables it once it has at least one picture.

```json
{
  "id": "arasaac",
  "name": "ARASAAC",
  "about": "One line shown as the menu tooltip, e.g. the licence.",
  "style": "card",
  "cards": { "go": "./public/aac/arasaac/go.webp", "crab": "https://…/crab.png" },
  "fromChapter": { "2": { "anchor": "./public/aac/arasaac/anchor-2.webp" } }
}
```

- `style`: `"card"` when each image is a whole card with its word printed on
  it (the Squidly AAC sheet exports); `"symbol"` when it is a picture alone and
  the game should write the word under it.
- `cards`: card id → image path or `https://` URL. A card the library leaves out
  is drawn with the game's own symbol, never borrowed from another library.
- `fromChapter` (optional): pictures that replace `cards` from that chapter on.

To add a library: put its images under `public/aac/<id>/` (or use URLs), add
`<id>.json` here, and add one import line to `symbolSets` in `src/card-art.js`.
Sheets exported from Squidly AAC (3564 × 2520, five columns) can be cut with a
script like `scripts/extract-mulberry-cards.mjs`. The card ids the game needs
are listed by `symbolSetCoverage` in `src/symbol-set.js`.
