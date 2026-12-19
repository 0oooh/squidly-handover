import assert from 'node:assert/strict'
import test from 'node:test'
import { createLookController, attachCursorFollow } from '../src/cursor-follow.js'

const pose = () => ({ gaze: { x: 2, y: -1 }, body: { yaw: 3, pitch: 4, roll: 1, lift: 8 }, eyes: { left: { height: 0.1 }, right: { height: 0.1 } } })

test('Open Mascot response: eyes lead, body follows, authored pose and blink stay intact', () => {
  const look = createLookController()
  const source = pose()
  const saved = structuredClone(source)
  look.sample(source, 0)
  look.setTarget({ x: 1, y: -0.6 })
  const early = look.sample(source, 32)
  assert.ok((early.gaze.x - source.gaze.x) / 10 > (early.body.yaw - source.body.yaw) / 12)
  let settled
  for (let time = 64; time <= 1800; time += 16) settled = look.sample(source, time)
  assert.ok(Math.abs(settled.gaze.x - 12) < 0.01)
  assert.ok(Math.abs(settled.body.yaw - 15) < 0.01)
  assert.deepEqual(source, saved)
  assert.deepEqual(settled.eyes, source.eyes)
  look.clear()
  for (let time = 1810; time < 4000; time += 16) settled = look.sample(source, time)
  assert.deepEqual(settled, source)
})

test('reduced motion retains direct gaze without moving the body', () => {
  const look = createLookController()
  look.setTarget({ x: 20, y: -20 })
  const source = pose()
  const followed = look.sample(source, 100, true)
  assert.deepEqual(followed.gaze, { x: 12, y: -9 })
  assert.deepEqual(followed.body, source.body)
})

test('game wiring works during dialogue and play; actions, menus and pointer exit release gaze', () => {
  const win = new EventTarget()
  Object.assign(win, { innerWidth: 1000, innerHeight: 800, matchMedia: () => ({ matches: false }) })
  const doc = new EventTarget()
  let menuOpen = false
  Object.assign(doc, { defaultView: win, documentElement: new EventTarget(), hidden: false, querySelector: () => menuOpen ? {} : null })
  const game = { ownerDocument: doc, dataset: { phase: 'cutscene' } }
  const host = { getBoundingClientRect: () => ({ left: 150, top: 150, width: 300, height: 350 }) }
  let modifier
  attachCursorFollow({ setPoseModifier: fn => { modifier = fn } }, game, host)
  const move = (type = 'mouse') => {
    const event = new Event('pointermove')
    Object.assign(event, { clientX: 950, clientY: 100, pointerType: type, buttons: 0 })
    doc.dispatchEvent(event)
  }
  let time = 0
  const settle = () => { let result; for (let i = 0; i < 140; i++) result = modifier(pose(), time += 16); return result }
  move()
  assert.ok(settle().gaze.x > 11, 'Dialogue must not disable cursor following')
  game.dataset.phase = 'play'
  assert.ok(settle().gaze.x > 11)
  game.dataset.phase = 'action'
  assert.deepEqual(settle(), pose())
  game.dataset.phase = 'play'
  move()
  menuOpen = true
  assert.deepEqual(settle(), pose())
  menuOpen = false
  move()
  assert.ok(settle().gaze.x > 11)
  const click = new Event('pointerdown')
  Object.assign(click, { pointerType: 'mouse' })
  doc.dispatchEvent(click)
  assert.ok(settle().gaze.x > 11, 'Selecting a word must not pull gaze back to center')
  doc.documentElement.dispatchEvent(new Event('pointerleave'))
  assert.deepEqual(settle(), pose())
  move('touch')
  assert.deepEqual(settle(), pose())
})

test('a changing authored gaze cannot pull the eyes away from a settled pointer', () => {
  const look = createLookController()
  look.setTarget({x: .6, y: .2})
  for (let t = 0; t < 2000; t += 16) look.sample(pose(), t)
  const left = pose(), right = pose()
  left.gaze.x = -15; right.gaze.x = 15
  left.body.yaw = -20; right.body.yaw = 20
  const a = look.sample(left, 2016), b = look.sample(right, 2032)
  assert.ok(Math.abs(a.gaze.x - b.gaze.x) < .01)
  assert.ok(Math.abs(a.body.yaw - b.body.yaw) < .01)
  assert.deepEqual(a.eyes, left.eyes, 'Keep expression and blinking')
})
