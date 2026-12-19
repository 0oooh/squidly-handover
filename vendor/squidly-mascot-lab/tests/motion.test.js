import test from 'node:test'
import assert from 'node:assert/strict'
import { createDefaultDefinition } from '../src/model.js'
import {
  MotionController,
  blinkAmountAt,
  getAnimationDuration,
  interpolatePose,
  sampleAnimation,
} from '../src/motion.js'

const allNumbers = value => {
  if (typeof value === 'number') return [value]
  if (Array.isArray(value)) return value.flatMap(allNumbers)
  if (value && typeof value === 'object') return Object.values(value).flatMap(allNumbers)
  return []
}

test('pose interpolation preserves the full pose structure', () => {
  const definition = createDefaultDefinition()
  const from = definition.expressions.neutral.pose
  const to = definition.expressions.curious.pose
  const middle = interpolatePose(from, to, 0.5)

  assert.equal(middle.tentacles.offsets.length, 3)
  assert.ok(middle.body.yaw < 0)
  assert.ok(middle.body.yaw > to.body.yaw)
  assert.ok(allNumbers(middle).every(Number.isFinite))
})

test('looping animations sample smoothly at arbitrary times', () => {
  const definition = createDefaultDefinition()
  const animation = definition.animations.idle
  const duration = getAnimationDuration(animation)
  const samples = [0, 120, 4300, duration - 2, duration + 800].map(time =>
    sampleAnimation(definition, 'idle', time),
  )

  assert.ok(duration > 10_000)
  assert.ok(samples.every(sample => allNumbers(sample.pose).every(Number.isFinite)))
  assert.equal(samples.at(-1).done, false)
})

test('play-once motions settle on their final expression', () => {
  const definition = createDefaultDefinition()
  const duration = getAnimationDuration(definition.animations.celebrate)
  const sample = sampleAnimation(definition, 'celebrate', duration + 5000, { reducedMotion: true })

  assert.equal(sample.done, true)
  assert.deepEqual(sample.pose, definition.expressions.proud.pose)
})

test('blink profiles close and reopen without changing the timeline', () => {
  const amounts = Array.from({ length: 120 }, (_, index) => blinkAmountAt(index * 100, 'normal'))
  assert.ok(amounts.some(value => value > 0.8))
  assert.ok(amounts.some(value => value === 0))
  assert.equal(blinkAmountAt(5000, 'none'), 0)
})

test('motion controller bridges between performances', () => {
  const definition = createDefaultDefinition()
  const controller = new MotionController(definition, 'idle', { autoplay: true })
  controller.startedAt = 0
  const before = controller.sample(400).pose
  controller.play('surprised', 400)
  const during = controller.sample(560).pose
  const after = controller.sample(1200).pose

  assert.ok(allNumbers(before).every(Number.isFinite))
  assert.ok(allNumbers(during).every(Number.isFinite))
  assert.ok(allNumbers(after).every(Number.isFinite))
  assert.equal(controller.getState(1200).animationKey, 'surprised')
})

