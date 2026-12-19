import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { attachGateReveal } from '../src/gate-reveal.js'

const file = path => new URL(`../${path}`, import.meta.url)
test('entrance rock uses lightweight painted alpha art and retains blocked/cleared states', async () => {
  const data = await readFile(file('public/entrance-rock.webp'))
  assert.equal(data.toString('ascii', 8, 12), 'WEBP')
  assert.equal(data.toString('ascii', 12, 16), 'VP8X')
  assert.ok(data[20] & 0x10)
  assert.ok(data.length < 50000)
  const css = await readFile(file('styles.css'), 'utf8')
  assert.match(css, /\.obstacle-rock\s*\{[^}]*entrance-rock\.webp/s)
  assert.doesNotMatch(css, /\.obstacle-rock::(?:before|after)/)
  assert.match(css, /data-scene="blocked"\] \.obstacle-rock/)
  assert.match(css, /data-scene="clear"\] \.obstacle-rock/)
})

test('scene props ship as small real-alpha images, with separate lid and bowl artwork', async () => {
  let bytes = 0
  for (const name of ['old-anchor', 'giant-shell-parts', 'compass-prop']) {
    const data = await readFile(file(`public/${name}.webp`))
    bytes += data.length
    assert.equal(data.toString('ascii', 8, 12), 'WEBP')
    assert.equal(data.toString('ascii', 12, 16), 'VP8X')
    assert.ok(data[20] & 0x10, `${name}: must have alpha, not a painted checkerboard`)
  }
  for (const name of ['chapter-02-echoing-chamber-clean', 'chapter-02-gate-open']) bytes += (await stat(file(`public/${name}.webp`))).size
  assert.ok(bytes < 350000, `New artwork totals ${bytes} bytes`)
})

test('Chapter 2 uses the bubble-free plate; the transparent HUD only hit-tests real controls', async () => {
  const css = await readFile(file('styles.css'), 'utf8')
  assert.match(css, /chapter-02-echoing-chamber-clean\.webp/)
  assert.doesNotMatch(css, /chapter-02-echoing-chamber\.png/)
  assert.match(css, /\.message-hud\s*\{[^}]*pointer-events: none/s)
  assert.match(css, /data-phase="play"\] \.message-hud :is\(button, \.message-slot, \.aac-grid\) \{ pointer-events: auto/)
  assert.match(css, /\.aac-grid \{ touch-action: pan-y; \}/)
  assert.doesNotMatch(css, /gate-glow|@keyframes gate-open|repeating-conic-gradient/)
})

test('giant shell keeps both painted parts and its open/awake/held scene states', async () => {
  const css = await readFile(file('styles.css'), 'utf8')
  assert.match(css, /giant-shell-parts\.webp/)
  assert.match(css, /\.shell-lower\s*\{[^}]*background-position: 100% 0/s)
  assert.match(css, /data-scene="chapter3-shell-open"\] \.shell-upper/)
  assert.match(css, /data-scene="chapter3-compass-held"\] \.shell-upper/)
  assert.match(css, /data-scene="chapter3-route-revealed"\] \.shell-upper/)
})

test('gate cutout uses the background source and shares its cover crop and camera parent', () => {
  const attrs = {}, imageAttrs = {}
  let attached
  const svg = { setAttribute: (key, value) => { attrs[key] = value }, querySelector: () => ({ setAttribute: (key,value) => { imageAttrs[key] = value } }) }
  const plate = { append: child => { attached = child } }
  const game = { querySelector: () => plate, ownerDocument: {
    defaultView: { getComputedStyle: () => ({ backgroundImage: 'url("http://localhost/painted-cave.webp")' }) },
    createElementNS: () => svg,
  } }
  attachGateReveal(game)
  assert.equal(attached, svg)
  assert.equal(attrs.viewBox, '0 0 1672 941')
  assert.equal(attrs.preserveAspectRatio, 'xMidYMid slice')
  assert.equal(imageAttrs.href, 'http://localhost/painted-cave.webp')
  assert.match(svg.innerHTML, /chapter-02-gate-open\.webp/)
  assert.match(svg.innerHTML, /class="gate-stone"><g clip-path="url\(#gate-opening-mask\)"/)
})

test('gate opens once and stays open into departure, without a looping glow', async () => {
  const css = await readFile(file('src/gate-reveal.css'), 'utf8')
  assert.match(css, /data-scene="chapter2-gate-open"/)
  assert.match(css, /data-scene="garden-gate"/)
  assert.doesNotMatch(css, /infinite|box-shadow|border:/)
  assert.match(css, /prefers-reduced-motion: reduce/)
})
