import test from 'node:test'
import assert from 'node:assert/strict'
import { createContextMotion } from '../src/journey-context-motion.js'

const fixture = () => {
  const frames = new Map(), events = {}, effects = []
  let next = 0, natural = { width: 260, height: 210 }
  const win = {
    requestAnimationFrame(fn) { frames.set(++next, fn); return next },
    cancelAnimationFrame(id) { frames.delete(id) },
    addEventListener(type, fn) { events[type] = fn },
    getComputedStyle(element) { return { width: `${element.offsetWidth}px`, height: `${element.offsetHeight}px`, opacity: '1', transform: 'none', getPropertyValue: () => '#abc' } },
  }
  const node = () => ({
    style: {}, classList: { add() {} }, setAttribute(name, value) { this[name] = value },
    remove() { this.removed = true },
    animate(keys, options) {
      const effect = { keys, options, cancel() { this.cancelled = true } }
      effects.push(effect); return effect
    },
  })
  const content = { ...node(), get offsetWidth() { return natural.width - 42 }, cloneNode: node }
  const panel = {
    style: {}, firstElementChild: content, ownerDocument: { defaultView: win },
    get offsetWidth() { return parseFloat(this.style.width) || natural.width },
    get offsetHeight() { return parseFloat(this.style.height) || natural.height },
    append(node) { this.ghost = node },
  }
  const media = { matches: false, addEventListener(type, fn) { this.change = fn } }
  const motion = createContextMotion(panel, media)
  let time = 0
  const tick = () => { time += 16; const batch = [...frames.values()]; frames.clear(); batch.forEach(fn => fn(time)) }
  return { motion, panel, media, frames, effects, events, tick, change: (width, height = 210) => () => { natural = { width, height } } }
}

test('context grows and shrinks without scaling text or jumping to final bounds', () => {
  const f = fixture()
  f.motion.update(f.change(380, 244))
  assert.equal(f.panel.style.width, '260px')
  assert.equal(f.panel.firstElementChild.style.width, '338px')
  assert.equal(f.panel.ghost.inert, true)
  assert.equal(f.panel.ghost['aria-hidden'], 'true')
  f.tick()
  assert.ok(parseFloat(f.panel.style.width) > 260 && parseFloat(f.panel.style.width) < 380)
  for (let i = 0; i < 120; i++) f.tick()
  assert.equal(f.panel.style.width, '')
  assert.equal(f.panel.offsetWidth, 380)
  f.motion.update(f.change(270))
  f.tick()
  assert.ok(parseFloat(f.panel.style.width) < 380 && parseFloat(f.panel.style.width) > 270)
  assert.ok(f.effects.every(effect => effect.keys.every(key => !key.transform.includes('scale'))))
})

test('rapid chapter changes carry current bounds and keep only one frame loop and outgoing layer', () => {
  const f = fixture()
  f.motion.update(f.change(380))
  for (let i = 0; i < 5; i++) f.tick()
  const live = f.panel.style.width, old = f.panel.ghost
  f.motion.update(f.change(290))
  assert.equal(f.panel.style.width, live)
  assert.equal(old.removed, true)
  assert.equal(f.frames.size, 1)
  for (let i = 0; i < 120; i++) f.tick()
  assert.equal(f.panel.offsetWidth, 290)
})

test('fractional bounds stay exact while text is locked to its destination width', () => {
  const f = fixture()
  f.motion.update(f.change(333.375, 221.625))
  assert.equal(f.panel.firstElementChild.style.width, '291.375px')
  for (let i = 0; i < 120; i++) f.tick()
  assert.equal(f.panel.offsetWidth, 333.375)
})

test('first paint, reduced motion, resizing and closing release all temporary dimensions', () => {
  const f = fixture()
  f.motion.update(f.change(280), false)
  assert.equal(f.frames.size, 0)
  f.motion.update(f.change(380))
  f.events.resize()
  assert.equal(f.frames.size, 0)
  assert.equal(f.panel.firstElementChild.style.width, '')
  f.media.matches = true
  f.motion.update(f.change(300))
  assert.equal(f.panel.offsetWidth, 300)
  assert.equal(f.frames.size, 0)
  f.media.matches = false
  f.motion.update(f.change(380))
  f.motion.reset()
  assert.equal(f.frames.size, 0)
  assert.equal(f.panel.style.height, '')
  assert.equal(f.panel.ghost.removed, true)
})
