import test from 'node:test'
import assert from 'node:assert/strict'
import { createJellySpring, deformJellyPoint, createJellyDeformation, attachJellyDrag } from '../src/jelly.js'

test('jelly saturates under a long pull, never translates and settles at identity', () => {
  const spring = createJellySpring()
  spring.pull(5000, -5000)
  let state
  for (let i = 0; i < 120; i++) state = spring.sample(1 / 60)
  assert.ok(state.x <= 1.001 && state.y >= -1.001)
  spring.release()
  let recoiled = false
  for (let i = 0; i < 240; i++) { state = spring.sample(1 / 60); if (state.x < 0) recoiled = true }
  assert.ok(recoiled)
  assert.equal(state.active, false)
  assert.deepEqual(deformJellyPoint({ x: 10, y: 10 }, { x: 10, y: 10, radius: 150 }, state), { x: 10, y: 10 })
})
test('jelly reversal carries current position; reduced motion returns identity', () => {
  const spring = createJellySpring()
  spring.pull(80, 0)
  for (let i = 0; i < 10; i++) spring.sample(1 / 60)
  const before = spring.sample(0)
  spring.pull(-80, 0)
  assert.equal(spring.sample(0).x, before.x)
  const reduced = spring.sample(1 / 60, true)
  assert.equal(reduced.active, false)
  assert.equal(reduced.x, 0)
})
test('jelly is bounded at 30, 60 and 120Hz', () => {
  for (const fps of [30, 60, 120]) {
    const spring = createJellySpring()
    spring.pull(200, -90)
    for (let i = 0; i < fps; i++) spring.sample(1 / fps)
    spring.release()
    for (let i = 0; i < fps * 5; i++) spring.sample(1 / fps)
    assert.equal(spring.sample(1 / fps).active, false)
  }
})
test('a drag consumes its click; a short tap still reaches the existing poke handler', () => {
  const handlers = {}, captured = new Set()
  const svg = {
    createSVGPoint: () => ({ matrixTransform() { return { x: this.x, y: this.y } } }),
    getScreenCTM: () => ({ inverse: () => ({}) }),
    querySelector: () => ({ getBBox: () => ({ width: 240, height: 340 }) }),
  }
  const doc = { addEventListener() {}, defaultView: { addEventListener() {} } }
  const host = {
    ownerDocument: doc, querySelector: () => svg,
    addEventListener(name, callback) { handlers[name] = callback },
    setPointerCapture(id) { captured.add(id) }, hasPointerCapture(id) { return captured.has(id) }, releasePointerCapture(id) { captured.delete(id) },
  }
  const game = { dataset: {} }
  const jelly = attachJellyDrag(game, host, () => true)
  const event = (x, y) => ({ pointerId: 1, isPrimary: true, button: 0, target: { closest: () => true }, clientX: x, clientY: y, preventDefault() {} })
  handlers.pointerdown(event(10, 10))
  handlers.pointermove(event(80, 10))
  jelly.apply({}, 100, false)
  assert.equal(game.dataset.jelly, 'held')
  handlers.pointerup(event(80, 10))
  assert.equal(jelly.consumeClick({ detail: 1 }), true)
  assert.equal(captured.size, 0)
  handlers.pointerdown(event(10, 10))
  handlers.pointermove(event(12, 12))
  handlers.pointerup(event(12, 12))
  assert.equal(jelly.consumeClick({ detail: 1 }), false)
  // A second input type cannot replace the held pointer or cancel its capture.
  handlers.pointerdown(event(10, 10))
  handlers.pointerdown({ ...event(10, 10), pointerId: 2 })
  handlers.pointermove(event(100, 10))
  handlers.pointercancel({ pointerId: 2 })
  handlers.lostpointercapture({ pointerId: 2 })
  assert.ok(captured.has(1))
  assert.equal(captured.has(2), false)
  // Cancelled drag must not eat the next, unrelated click on host padding.
  handlers.pointercancel({ pointerId: 1 })
  handlers.pointerdown({ ...event(10, 10), target: { closest: () => null } })
  assert.equal(jelly.consumeClick({ detail: 1 }), false)
  jelly.cancel()
  assert.deepEqual(jelly.deform({ x: 10, y: 10 }), { x: 10, y: 10 })
})

test('pulling the bottom extends the grabbed area; the upper body stays unchanged', () => {
  const grip = { x: 280, y: 440, radius: 180 }
  const motion = { x: 0, y: 0.8 }
  assert.ok(deformJellyPoint(grip, grip, motion).y > 500)
  assert.deepEqual(deformJellyPoint({ x: 280, y: 160 }, grip, motion), { x: 280, y: 160 })
  const nearby = deformJellyPoint({ x: 290, y: 400 }, grip, motion)
  assert.ok(nearby.y > 400 && nearby.y - 400 < deformJellyPoint(grip, grip, motion).y - 440)
})
test('top and side grabs displace only their neighbourhood in the pull direction', () => {
  for (const [grip, motion, far] of [
    [{ x: 280, y: 100, radius: 180 }, { x: 0, y: -1 }, { x: 280, y: 430 }],
    [{ x: 160, y: 260, radius: 180 }, { x: -1, y: 0 }, { x: 410, y: 260 }],
  ]) {
    const moved = deformJellyPoint(grip, grip, motion)
    assert.ok((moved.x - grip.x) * motion.x + (moved.y - grip.y) * motion.y > 0)
    assert.deepEqual(deformJellyPoint(far, grip, motion), far)
  }
})
test('re-grabbing during recoil retains the visible deformation without a snap', () => {
  const model = createJellyDeformation()
  model.grab({ x: 280, y: 430 }, 180)
  model.pull(0, 150)
  for (let i = 0; i < 30; i++) model.sample(1 / 60)
  model.release()
  model.sample(1 / 60)
  const point = { x: 280, y: 420 }
  const before = model.deform(point)
  model.grab({ x: 170, y: 170 }, 180)
  assert.deepEqual(model.deform(point), before)
  model.pull(-80, -60)
  model.sample(1 / 60)
  model.release()
  for (let i = 0; i < 300; i++) model.sample(1 / 60)
  assert.deepEqual(model.deform(point), point)
})
