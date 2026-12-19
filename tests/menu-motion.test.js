import test from 'node:test'
import assert from 'node:assert/strict'
import { createMenuMotion } from '../src/menu-motion.js'

const setup = (reduce = false) => {
  let timestamp = 0
  let id = 0
  const frames = new Map()
  const events = {}
  const win = {
    requestAnimationFrame(callback) { frames.set(++id, callback); return id },
    cancelAnimationFrame(key) { frames.delete(key) },
    addEventListener(name, callback) { events[name] = callback },
  }
  const node = () => ({ hidden: true, inert: false, style: {}, attributes: {}, ownerDocument: { defaultView: win }, setAttribute(key, value) { this.attributes[key] = value } })
  const panel = node()
  const guide = node()
  const media = { matches: reduce, addEventListener(name, callback) { events[`media:${name}`] = callback } }
  const content = { offsetHeight: 500, getBoundingClientRect: () => ({ height: 480 }) }
  const motion = createMenuMotion(panel, guide, content, media)
  const tick = (count = 1) => {
    for (let index = 0; index < count; index++) {
      timestamp += 1000 / 60
      const callbacks = [...frames.values()]
      frames.clear()
      callbacks.forEach(callback => callback(timestamp))
    }
  }
  return { panel, guide, motion, media, events, frames, tick, content }
}

test('menu opens/closes progressively and closing immediately removes interaction', () => {
  const { panel, motion, tick, frames } = setup()
  motion.setMenuOpen(true)
  assert.equal(panel.hidden, false)
  assert.equal(panel.inert, false)
  tick(5)
  assert.ok(panel.style.opacity > 0 && panel.style.opacity < 1)
  tick(100)
  assert.equal(panel.style.opacity, 1)
  assert.equal(frames.size, 0)
  motion.setMenuOpen(false)
  assert.equal(panel.inert, true)
  assert.equal(panel.attributes['aria-hidden'], 'true')
  assert.equal(panel.hidden, false)
  tick(100)
  assert.equal(panel.hidden, true)
  assert.equal(frames.size, 0)
})

test('guide height expands and can reverse mid-flight without snapping or stale hide', () => {
  const { guide, motion, tick } = setup()
  motion.setMenuOpen(true)
  tick(100)
  motion.setGuideOpen(true)
  tick(6)
  const partial = guide.style.height
  assert.ok(parseFloat(partial) > 0 && parseFloat(partial) < 500)
  motion.setGuideOpen(false)
  assert.equal(guide.style.height, partial)
  assert.equal(guide.inert, true)
  tick(3)
  motion.setGuideOpen(true)
  tick(100)
  assert.equal(guide.style.height, '500px')
  assert.equal(guide.hidden, false)
  assert.equal(guide.inert, false)
  motion.setGuideOpen(false)
  tick(100)
  assert.equal(guide.style.height, '0px')
  assert.equal(guide.hidden, true)
})

test('quick menu reversal retains expanded guide and no old close callback hides it', () => {
  const { panel, guide, motion, tick } = setup()
  motion.setMenuOpen(true)
  motion.setGuideOpen(true)
  tick(100)
  motion.setMenuOpen(false)
  tick(8)
  const partial = panel.style.opacity
  motion.setMenuOpen(true)
  assert.equal(panel.style.opacity, partial)
  tick(100)
  assert.equal(panel.hidden, false)
  assert.equal(panel.inert, false)
  assert.equal(guide.style.height, '500px')
})

test('reduced motion settles immediately, including a preference change mid-animation', () => {
  const { panel, guide, motion, media, events, tick, frames } = setup()
  motion.setMenuOpen(true)
  motion.setGuideOpen(true)
  tick(3)
  media.matches = true
  events['media:change']()
  assert.equal(panel.style.opacity, 1)
  assert.equal(guide.style.height, '500px')
  assert.equal(frames.size, 0)
  motion.setMenuOpen(false)
  assert.equal(panel.hidden, true)
  assert.equal(frames.size, 0)
})

test('expanding and collapsing source disclosures remeasures the guide without clipping links', () => {
  const { guide, motion, content, tick, frames } = setup()
  motion.setMenuOpen(true)
  motion.setGuideOpen(true)
  tick(100)
  content.offsetHeight = 1100
  motion.refresh(); tick(100)
  assert.equal(guide.style.height, '1100px')
  content.offsetHeight = 500
  motion.refresh(); tick(100)
  assert.equal(guide.style.height, '500px')
  assert.equal(frames.size, 0)
  motion.setMenuOpen(false); tick(100)
  motion.refresh(); tick(100)
  assert.equal(guide.hidden, false)
})
