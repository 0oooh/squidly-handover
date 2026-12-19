import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { attachStartScreen, prepareOpening } from '../src/start-screen.js'

const flush = async () => { await Promise.resolve(); await Promise.resolve() }
const setup = ({ reduced = false, prepare = async () => {} } = {}) => {
  const calls = [], timers = []
  const win = { matchMedia: () => ({ matches: reduced }), setTimeout: (fn, duration) => timers.push({ fn, duration }) }
  const button = new EventTarget()
  Object.assign(button, { setAttribute: (key, value) => { button[key] = value } })
  const screen = { hidden: false, dataset: {}, style: { setProperty: (key, value) => { screen[key] = value } } }
  const game = { inert: true, ownerDocument: { defaultView: win }, querySelector: () => ({ focus: () => calls.push('focus') }) }
  const status = {}
  attachStartScreen({ screen, button, status, game, prepare, unlock: () => calls.push('audio'), start: () => calls.push('game') })
  return { button, screen, game, calls, timers, status, click: () => button.dispatchEvent(new Event('click')) }
}

test('loading and idle title screen never start audio or the game', async () => {
  let ready
  const ui = setup({ prepare: () => new Promise(resolve => { ready = resolve }) })
  assert.equal(ui.button.disabled, true)
  ui.click()
  assert.deepEqual(ui.calls, [])
  ready(); await flush()
  assert.equal(ui.button.disabled, false)
  assert.equal(ui.game.inert, true)
  assert.deepEqual(ui.calls, [])
})

test('Play unlocks audio in the gesture; one dissolve finishes before one opening starts', async () => {
  const ui = setup(); await flush()
  ui.click(); ui.click()
  assert.deepEqual(ui.calls, ['audio'])
  assert.equal(ui.timers.length, 1)
  assert.equal(ui.timers[0].duration, 900)
  assert.equal(ui.screen['--start-reveal-duration'], '900ms')
  assert.equal(ui.screen.dataset.state, 'leaving')
  assert.equal(ui.screen.hidden, false)
  assert.equal(ui.game.inert, true)
  ui.timers[0].fn()
  assert.deepEqual(ui.calls, ['audio', 'game', 'focus'])
  assert.equal(ui.game.inert, false)
  assert.equal(ui.screen.hidden, true)
  ui.click()
  assert.equal(ui.timers.length, 1)
})

test('reduced motion keeps the start gesture with a short dissolve', async () => {
  const ui = setup({ reduced: true }); await flush(); ui.click()
  assert.equal(ui.timers[0].duration, 160)
  assert.equal(ui.screen['--start-reveal-duration'], '160ms')
})

test('an opening asset failure offers a real retry, not a broken game', async () => {
  let attempts = 0
  const ui = setup({ prepare: async () => { if (++attempts === 1) throw new Error('offline') } })
  await flush()
  assert.equal(ui.button['aria-label'], 'Retry loading')
  assert.match(ui.status.textContent, /Couldn’t load/)
  ui.click(); await flush()
  assert.equal(attempts, 2)
  assert.equal(ui.button['aria-label'], 'Start game')
  assert.deepEqual(ui.calls, [])
  ui.click()
  assert.deepEqual(ui.calls, ['audio'])
})

test('preparation decodes home and all opening plates before resolving', async () => {
  const decoded = [], sources = []
  const doc = { fonts: { ready: Promise.resolve() }, defaultView: {
    getComputedStyle: selector => ({ backgroundImage: `url("http://localhost/${selector}.webp")` }),
    Image: class { set src(value) { this.source = value; sources.push(value) } async decode() { decoded.push(this.source) } },
  } }
  await prepareOpening({ ownerDocument: doc, querySelector: selector => selector })
  assert.deepEqual(sources, ['.background', '.home-reef-background', '.opening-ocean-background', '.cutscene-canopy-background'].map(selector => `http://localhost/${selector}.webp`))
  assert.deepEqual(decoded, sources)
})

test('starting a cinematic focuses Skip instead of the hidden Continue control', async () => {
  const ui = setup(); await flush()
  const focused = []
  ui.game.dataset = { phase: 'cinematic' }
  ui.game.querySelector = selector => ({ focus: () => focused.push(selector) })
  ui.click(); ui.timers[0].fn()
  assert.deepEqual(focused, ['#skip-button'])
})

test('the compass title dissolves to the opening reef, gated behind the Play gesture', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  const css = await readFile(new URL('../src/start-screen.css', import.meta.url), 'utf8')
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(html, /data-phase="ready" data-scene="opening-home" data-lighting="ambient" inert/)
  assert.match(html, /aria-label="Start game" disabled/)
  assert.match(html, /id="game-title"><img src="\.\/public\/start-wordmark.svg" alt="Squidly — Guide Me Home"/)
  assert.match(css, /transition: opacity var\(--start-reveal-duration, 900ms\)/)
  assert.match(css, /\.start-screen\[data-state="leaving"\] \{ opacity: 0;/)
  assert.doesNotMatch(main, /audio\.tryAutoplay\(/)
  assert.match(main, /autoplay: false/)
})

test('the start screen keeps the compass, lettering, mascot and bubbles as standalone vectors', async () => {
  for (const name of ['wordmark', 'squidly', 'bubbles']) {
    const svg = await readFile(new URL(`../public/start-${name}.svg`, import.meta.url), 'utf8')
    assert.doesNotMatch(svg, /<image\b|<script\b|data:image\//)
    for (const [, id] of svg.matchAll(/(?:href="|url\()#([\w-]+)/g)) {
      assert.ok(svg.includes(`id="${id}"`), `Missing ${id} in ${name}`)
    }
    if (name === 'wordmark') assert.match(svg, /href="#dial"/)
  }
})
