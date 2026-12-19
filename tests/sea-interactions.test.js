import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { attachSeaBubbles, bubblePlacements } from '../src/sea-bubbles.js'
import { waterStrength, attachWaterRefraction, visibleWaterBackground } from '../src/water-refraction.js'

const bubbleSetup = () => {
  const buttons = [], timers = new Map(), events = {}, sounds = []
  const doc = {
    hidden: false,
    defaultView: { setTimeout(fn) { const id = Symbol(); timers.set(id, fn); return id }, clearTimeout(id) { timers.delete(id) } },
    addEventListener(type, fn) { events[type] = fn },
    createElement() {
      const handlers = {}, attrs = {}
      return { style: {}, dataset: {}, setAttribute(k, v) { attrs[k] = v }, removeAttribute(k) { delete attrs[k] },
        addEventListener(type, fn) { handlers[type] = fn }, handlers, attrs }
    },
  }
  const classes = new Set()
  const container = { ownerDocument: doc, append(b) { buttons.push(b) }, classList: { toggle(name, on) { on ? classes.add(name) : classes.delete(name) } } }
  const bubbles = attachSeaBubbles(container, { play: sound => sounds.push(sound) })
  return { buttons, timers, events, doc, sounds, bubbles, classes }
}
test('fixed bubble pool pops once per cooldown without touching game progress', () => {
  const h = bubbleSetup()
  assert.equal(h.buttons.length, bubblePlacements.length)
  const b = h.buttons[0]
  b.handlers.click(); b.handlers.click()
  assert.deepEqual(h.sounds, ['bubble-pop'])
  assert.equal(b.attrs['aria-disabled'], 'true')
  assert.equal(h.timers.size, 1)
  const [timer, callback] = h.timers.entries().next().value
  h.timers.delete(timer); callback()
  assert.equal(b.dataset.popped, undefined)
  b.handlers.click()
  assert.equal(h.sounds.length, 2)
  h.bubbles.reset()
  assert.equal(h.timers.size, 0)
  assert.ok(h.buttons.every(button => !button.dataset.popped))
})
test('hidden page pauses floating bubbles, clears cooldowns and cannot play pop sounds', () => {
  const h = bubbleSetup()
  h.buttons[0].handlers.click()
  h.doc.hidden = true; h.events.visibilitychange()
  assert.equal(h.timers.size, 0)
  assert.ok(h.classes.has('is-paused'))
  h.buttons[0].handlers.click()
  assert.equal(h.sounds.length, 1)
  h.doc.hidden = false; h.events.visibilitychange()
  assert.ok(!h.classes.has('is-paused'))
})
test('water response follows velocity with a strict upper bound', () => {
  assert.equal(waterStrength(0, 16), 0)
  assert.ok(waterStrength(3, 16) < waterStrength(15, 16))
  assert.equal(waterStrength(10000, 0), 1)
  assert.ok(waterStrength(15, 32) < waterStrength(15, 16))
})
test('water only paints while moving; reduced motion, UI gestures and scene changes stop refraction', () => {
  const events = {}, docEvents = {}, frames = new Map(), styles = {}, sample = { style: {} }
  let now = 0, nextFrame = 0, mutation
  const media = { matches: false, addEventListener(type, fn) { events.media = fn } }
  const doc = { hidden: false, addEventListener(type, fn) { docEvents[type] = fn } }
  const background = { clientWidth: 1040, clientHeight: 740, prepend(layer) { layer.parentElement = this },
    getBoundingClientRect: () => ({ left: -20, top: -20, width: 1040, height: 740 }) }
  const lens = { style: {}, querySelector: () => sample }
  const distortion = { style: {} }
  const layer = { style: styles, querySelector: selector => selector === '.water-lens' ? lens : selector === '.water-distortion' ? distortion : sample }
  doc.defaultView = {
    matchMedia: () => media, performance: { now: () => now },
    requestAnimationFrame(fn) { frames.set(++nextFrame, fn); return nextFrame }, cancelAnimationFrame(id) { frames.delete(id) },
    addEventListener(type, fn) { events[type] = fn },
    getComputedStyle: () => ({ opacity: '1', backgroundImage: 'url(cave.png)', backgroundSize: 'cover', backgroundPosition: '50% 50%', filter: 'none' }),
    MutationObserver: class { constructor(fn) { mutation = fn } observe() {} },
  }
  const game = { ownerDocument: doc, dataset: { phase: 'play' },
    querySelector: selector => selector === '.water-refraction' ? layer : { setAttribute() {} },
    querySelectorAll: () => [background], addEventListener(type, fn) { events[type] = fn },
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
  }
  attachWaterRefraction(game)
  const move = (x, ui = false) => { now += 16; events.pointermove({ clientX: x, clientY: 140, isPrimary: true, buttons: 0, pointerType: 'mouse', target: { closest: () => ui } }) }
  const tick = () => { now += 16; const batch = [...frames.values()]; frames.clear(); batch.forEach(fn => fn(now)) }
  move(10); move(30); tick()
  assert.ok(Number(styles.opacity) > 0)
  assert.equal(sample.style.backgroundImage, 'url(cave.png)')
  assert.equal(layer.parentElement, background, 'sample inherits camera and lighting inside its painted plate')
  assert.equal(sample.style.filter, undefined, 'never apply the source brightness a second time')
  for (let i = 0; i < 100; i++) tick()
  assert.equal(frames.size, 0)
  assert.equal(styles.opacity, '0')
  move(10, true); move(30, true)
  assert.equal(frames.size, 0)
  move(10); move(40); tick(); mutation()
  assert.equal(frames.size, 0)
  media.matches = true; events.media(); move(10); move(40)
  assert.equal(frames.size, 0)
})

test('water selects every painted scene, including gate, home and current, in actual stacking order', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  const names = [...html.matchAll(/class="([^"]+)" data-water-background/g)].map(match => match[1])
  assert.equal(names.length, 10)
  for (const name of ['tide-background', 'home-reef-background', 'opening-ocean-background']) assert.ok(names.includes(name))
  for (const current of names) {
    const plates = names.map((name, i) => ({ name, opacity: name === current || i === 0 ? '1' : '0', zIndex: String(i) }))
    assert.equal(visibleWaterBackground(plates, p => p).name, current)
  }
  const rear = { opacity: '1', zIndex: '0' }, front = { opacity: '.6', zIndex: '4' }
  assert.equal(visibleWaterBackground([rear, front], p => p), null, 'no stale plate during a crossfade')
  front.opacity = '1'
  assert.equal(visibleWaterBackground([front, rear], p => p), front, 'z-index takes priority over DOM order')
  front.visibility = 'hidden'
  assert.equal(visibleWaterBackground([rear, front], p => p), rear)
})
test('character art is shipped; pointer hover never pauses or redirects a bubble', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /crab-guide\.webp/)
  assert.doesNotMatch(html, /crab-claw|crab-eye|foreground-bubbles/)
  const css = await readFile(new URL('../src/sea-interactions.css', import.meta.url), 'utf8')
  assert.doesNotMatch(css, /:hover[^{}]*\{[^}]*animation-play-state/)
  assert.doesNotMatch(css, /:focus-visible\s*\{[^}]*top:/)
  assert.match(css, /\[data-keyboard-focus\][^{}]*\{ animation-play-state: paused/)
  const art = await stat(new URL('../public/crab-guide.webp', import.meta.url))
  assert.ok(art.size > 10000 && art.size < 200000)
})
