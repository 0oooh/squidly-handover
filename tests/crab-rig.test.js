import test from 'node:test'
import assert from 'node:assert/strict'
import { crabGaze, crabVisible, crabIsSad, attachCrabRig } from '../src/crab-rig.js'
import { readFile } from 'node:fs/promises'

test('crab shows sadness before help and happiness after crossing, including the recap', () => {
  for (const scene of ['tide-wide', 'tide-detail', 'tide-reveal', 'chapter4-arrival', 'chapter4-understood']) assert.ok(crabIsSad(scene))
  for (const scene of ['chapter2-arrival', 'chapter4-ready', 'chapter4-crossed', 'chapter5-friend']) assert.equal(crabIsSad(scene), false)
  assert.ok(crabVisible('chapter5-friend'))
})

test('mirrored crab tracks the pointer within its eye whites at any viewport scale', () => {
  const rect = { left: 700, top: 200, width: 300, height: 200 }
  assert.ok(crabGaze({ x: 200, y: 260 }, rect).x > 0, 'positive texture offset is screen-left')
  assert.ok(crabGaze({ x: 1200, y: 260 }, rect).x < 0)
  for (const x of [-10000, 0, 500, 10000]) for (const y of [-10000, 300, 10000]) {
    const p = crabGaze({ x, y }, rect)
    assert.ok(Math.abs(p.x) <= 9 && Math.abs(p.y) <= 6)
  }
})
test('crab rig is active only in its own scenes', () => {
  for (const scene of ['chapter2-arrival', 'chapter2-help', 'transition-crab', 'transition-reveal', 'garden-gate']) assert.ok(crabVisible(scene))
  for (const scene of ['opening', 'garden-canopy', 'chapter3-arrival', undefined]) assert.ok(!crabVisible(scene))
})
test('UI phase cannot reposition or bob the crab body', async () => {
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8')
  assert.doesNotMatch(css, /data-phase[^{}]*\.crab-npc\s*\{/)
  assert.doesNotMatch(css, /animation:\s*crab-bob/)
  assert.doesNotMatch(css, /data-scene="garden-gate"\]\s*\.crab-npc\s*\{[^}]*\b(right|bottom|left|top):/)
})

test('reduced-motion eyes return to Squidly after pointer expiry or leaving the page', () => {
  const frames = new Map(), timers = new Map(), events = {}, pupils = [{ setAttribute(k, v) { this[k] = v } }]
  let now = 0, id = 0
  const doc = { hidden: false, addEventListener(type, fn) { events[type] = fn } }
  doc.defaultView = {
    matchMedia: () => ({ matches: true, addEventListener() {} }), performance: { now: () => now },
    requestAnimationFrame(fn) { frames.set(++id, fn); return id }, cancelAnimationFrame(key) { frames.delete(key) },
    setTimeout(fn) { timers.set(++id, fn); return id }, clearTimeout(key) { timers.delete(key) },
    addEventListener(type, fn) { events[type] = fn }, MutationObserver: class { observe() {} },
  }
  const host = { ownerDocument: doc, querySelector: () => ({ setAttribute() {} }), querySelectorAll: () => pupils,
    getBoundingClientRect: () => ({ left: 700, top: 200, width: 300, height: 200 }) }
  const mascot = { getBoundingClientRect: () => ({ left: 100, top: 200, width: 200, height: 200 }) }
  attachCrabRig(host, mascot, { dataset: { scene: 'chapter2-help' } })
  const tick = () => { now += 16; const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(fn => fn(now)) }
  const move = () => events.pointermove({ isPrimary: true, pointerType: 'mouse', buttons: 0, clientX: 1800, clientY: 250 })
  tick(); const neutral = pupils[0].transform
  move(); tick(); assert.notEqual(pupils[0].transform, neutral)
  now += 2200; timers.values().next().value(); tick()
  assert.equal(pupils[0].transform, neutral)
  move(); tick(); events.pointerleave(); tick()
  assert.equal(pupils[0].transform, neutral)
  assert.equal(frames.size, 0, 'no continuous reduced-motion frame loop')
})
