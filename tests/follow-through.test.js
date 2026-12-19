import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createFollowThrough, rigPosition } from '../src/follow-through.js'

const pose = () => ({ body: { roll: 3, yaw: -4 }, tentacles: { offsets: [.1, 0, -.1], spread: .04 } })
// Travel at `speed` rig units per second for `ms`, sampling every frame.
const run = (motion, state, speed, ms) => {
  const frames = []
  for (let elapsed = 0; elapsed < ms; elapsed += 16) {
    state.time += 16
    state.x += speed.x * .016
    state.y += speed.y * .016
    const { body, tentacles } = motion.sample(pose(), state.time, { x: state.x, y: state.y })
    frames.push({ ...tentacles, body, lean: body.lean })
  }
  return frames
}

test('hovering in place ripples the arms without dragging anything or touching authored channels', () => {
  const motion = createFollowThrough(), state = { time: 0, x: 400, y: 300 }
  const source = pose()
  const frames = run(motion, state, { x: 0, y: 0 }, 1000)
  for (const frame of frames) {
    assert.deepEqual(frame.trail, { x: 0, y: 0 })
    assert.equal(frame.lean, 0)
  }
  for (let i = 1; i < frames.length; i++) assert.ok(frames[i].ripple > frames[i - 1].ripple)
  assert.deepEqual(frames.at(-1).offsets, source.tentacles.offsets)
  assert.equal(frames.at(-1).spread, source.tentacles.spread)
  assert.deepEqual({ ...frames.at(-1).body, lean: undefined }, { ...source.body, lean: undefined })
})

test('arm tips and the top of the mantle trail behind a swim, then spring back past centre and settle', () => {
  const motion = createFollowThrough(), state = { time: 0, x: 0, y: 300 }
  run(motion, state, { x: 0, y: 0 }, 100)
  const swimming = run(motion, state, { x: 600, y: 0 }, 700)
  assert.ok(swimming.at(-1).trail.x < -8, 'moving right leaves the arm tips to the left')
  assert.ok(swimming.at(-1).lean < -4, 'and leans the top to the left')
  assert.ok(Math.abs(swimming.at(-1).lean) < Math.abs(swimming.at(-1).trail.x), 'the top only leans a little')
  for (const frame of swimming) assert.ok(Math.abs(frame.trail.x) <= 30 && frame.trail.y === 0 && Math.abs(frame.lean) <= 12)
  const stopping = run(motion, state, { x: 0, y: 0 }, 3000)
  assert.ok(stopping.some(frame => frame.trail.x > .5), 'arms overshoot once the body stops')
  assert.ok(stopping.some(frame => frame.lean > .2), 'so does the top')
  assert.ok(Math.abs(stopping.at(-1).trail.x) < .05 && Math.abs(stopping.at(-1).lean) < .05)
})

test('rising stretches the arms behind the body and swimming quickens the ripple', () => {
  const motion = createFollowThrough(), state = { time: 0, x: 0, y: 600 }
  const still = run(motion, state, { x: 0, y: 0 }, 500)
  const rising = run(motion, state, { x: 0, y: -500 }, 500)
  assert.ok(rising.at(-1).trail.y > 4 && rising.at(-1).trail.y <= 16)
  assert.equal(rising.at(-1).lean, 0, 'only sideways travel leans the top')
  assert.ok(rising.at(-1).ripple - rising[0].ripple > (still.at(-1).ripple - still[0].ripple) * 1.5)
})

test('a scene cut, a resize or a stalled tab never whips the body', () => {
  const motion = createFollowThrough(), state = { time: 0, x: 100, y: 100 }
  run(motion, state, { x: 0, y: 0 }, 100)
  state.x += 900
  const after = run(motion, state, { x: 0, y: 0 }, 200).at(-1)
  assert.deepEqual([after.trail, after.lean], [{ x: 0, y: 0 }, 0])
  state.time += 30000
  const late = motion.sample(pose(), state.time, { x: state.x + 40, y: state.y })
  assert.ok(Math.abs(late.tentacles.trail.x) <= 30 && Math.abs(late.body.lean) <= 12 && Number.isFinite(late.tentacles.ripple))
})

test('position is measured in rig units, so the motion matches at every screen size', async () => {
  const box = (left, top, width) => ({ getBoundingClientRect: () => ({ left, top, width, height: width }) })
  assert.deepEqual(rigPosition(box(100, 50, 280)), { x: 480, y: 380 })
  assert.deepEqual(rigPosition(box(200, 100, 560)), { x: 480, y: 380 })
  assert.ok(Number.isFinite(rigPosition(box(0, 0, 0)).x))
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  // Reduced motion keeps the authored pose; a poke still passes through.
  assert.match(main, /jelly\.apply\(reduce \? posed : followThrough\.sample\(posed, timestamp, rigPosition\(elements\.mascotHost\.parentElement\)\)/)
})
