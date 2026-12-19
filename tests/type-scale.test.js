import test from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const read = name => readFile(new URL(name, root), 'utf8')
const sheets = async () => ['styles.css', 'ui-preview.css', ...(await readdir(new URL('src/', root))).filter(name => name.endsWith('.css')).map(name => `src/${name}`)]

test('the game is set in Fredoka, drawn a little larger to keep the size of the words', async () => {
  const [css, html, licence] = await Promise.all(['styles.css', 'index.html', 'public/fonts/Fredoka-OFL.txt'].map(read))
  const faces = css.match(/@font-face \{[^}]*\}/g)
  assert.equal(faces.length, 1)
  assert.match(faces[0], /font-family: Fredoka;[^}]*font-weight: 300 700;[^}]*size-adjust: 112%;[^}]*url\("\.\/public\/fonts\/fredoka-latin\.woff2"\)/)
  assert.match(html, /<link rel="preload" href="\.\/public\/fonts\/fredoka-latin\.woff2" as="font" type="font\/woff2" crossorigin \/>/)
  assert.match(licence, /The Fredoka Project Authors/)
  assert.match(licence, /SIL OPEN FONT LICENSE Version 1\.1/)
  for (const name of await sheets()) {
    const families = [...(await read(name)).matchAll(/font(?:-family)?:[^;}]*?([A-Z][A-Za-z ]+), sans-serif/g)].map(match => match[1])
    assert.deepEqual([...new Set(families)].filter(family => family !== 'Fredoka'), [], name)
  }
})

test('font sizes are counted in design pixels, so the words grow with a large window', async () => {
  const css = await read('styles.css')
  // 1px up to a window of 1440 by 900; registered as a length so that the script can read it too.
  assert.match(css, /@property --px \{ syntax: '<length>'; inherits: true; initial-value: 1px; \}/)
  assert.match(css, /--px: clamp\(1px, min\(100vw \/ 1440, 100vh \/ 900\), 1\.6px\);/)
  let counted = 0
  for (const name of await sheets()) {
    const rules = []
    let depth = 0
    for (const [index, line] of (await read(name)).split('\n').entries()) {
      // A rule for a small window may keep plain pixels: a design pixel is 1px there.
      const small = rules.some(rule => /max-(width|height)/.test(rule.prelude))
      for (const [, value] of line.matchAll(/(?<![-\w])font(?:-size)?:\s*([^;}]+)/g)) {
        if (small) continue
        if (/\dpx/.test(value)) assert.ok(value.includes('var(--px)'), `${name}:${index + 1} sets a size in plain pixels: ${value.trim()}`)
        if (value.includes('var(--px)')) counted += 1
      }
      for (const token of line.matchAll(/(@[^{};]+)\{|\{|\}/g)) {
        if (token[0] === '}') { depth -= 1; if (rules.at(-1)?.depth === depth) rules.pop() }
        else { if (token[1]) rules.push({ prelude: token[1], depth }); depth += 1 }
      }
    }
    assert.equal(depth, 0, name)
  }
  assert.ok(counted > 90, `${counted} sizes checked`)
})

test('the speech bubble is as wide in the script as in the style sheet, in design pixels', async () => {
  const [css, main] = await Promise.all(['styles.css', 'src/main.js'].map(read))
  assert.match(css, /width: min\(calc\(470 \* var\(--px\)\), calc\(100% - 40px\)\);/)
  assert.match(css, /width: min\(calc\(370 \* var\(--px\)\), calc\(100% - 40px\)\);/)
  assert.match(main, /const designPixel = parseFloat\(getComputedStyle\(elements\.game\)\.getPropertyValue\('--px'\)\) \|\| 1/)
  assert.match(main, /const preferred = \(elements\.dialogue\.dataset\.mode === 'reaction' \? 370 : 470\) \* designPixel/)
})
