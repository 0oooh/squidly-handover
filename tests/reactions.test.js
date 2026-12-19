import test from 'node:test'
import assert from 'node:assert/strict'
import { createDefaultDefinition, validateDefinition } from '../vendor/squidly-mascot-lab/src/model.js'
import { sampleAnimation } from '../vendor/squidly-mascot-lab/src/motion.js'
import { addPokeAnimation, applyPokeMotion, pokeLines, retryLine } from '../src/character-reactions.js'
import { createDefinition, applyExpressionMotion } from 'open-mascot'
import { challenges } from '../src/chapter-data.js'
import { createChapterState, placeCard, checkMessage } from '../src/game.js'
import { stepSpring, dockRow } from '../src/spring.js'

test('retry dialogue is contextual; a repeat gives a clearer hint without changing cards', () => {
  let state = createChapterState(1)
  state = placeCard(placeCard(state, 'get', 0), 'rock', 1)
  const result = checkMessage(state)
  const before = structuredClone(result.state)
  assert.match(retryLine(challenges[1], state.message, 1), /rock/i)
  assert.match(retryLine(challenges[1], state.message, 2), /get a light/i)
  assert.deepEqual(result.state, before)
  assert.deepEqual(result.wrongIndices, [1])
})

test('retry does not judge partial or correct messages and distinguishes card order', () => {
  assert.equal(retryLine(challenges[1], ['get', null]), null)
  assert.equal(retryLine(challenges[1], ['get', 'light']), null)
  assert.match(retryLine(challenges[1], ['light', 'get']), /different order/)
  for (const challenge of challenges.filter(task => task.target)) {
    const wrong = [...challenge.target]
    wrong[0] = challenge.cardIds.find(id => !challenge.target.includes(id))
    assert.equal(typeof retryLine(challenge, wrong), 'string')
  }
})

test('game-only anger is valid, quivers, and does not alter the existing mascot presets', () => {
  const definition = createDefaultDefinition()
  const original = structuredClone(definition)
  addPokeAnimation(definition)
  assert.equal(validateDefinition(definition).ok, true)
  for (const [key, value] of Object.entries(original.expressions)) assert.deepEqual(definition.expressions[key], value)
  for (const [key, value] of Object.entries(original.animations)) assert.deepEqual(definition.animations[key], value)
  const base = definition.expressions['game-angry'].pose
  const left = applyPokeMotion(base, 710)
  const right = applyPokeMotion(base, 840)
  assert.notEqual(left.body.roll, right.body.roll)
  assert.equal(left.eyes.left.rotation, -31)
  assert.equal(left.eyes.right.rotation, 31)
  assert.equal(new Set(pokeLines).size, pokeLines.length)
  const studio = createDefinition().expressions.angry
  const { body, ...rest } = base
  assert.deepEqual(body, studio.pose.blob)
  const expected = applyExpressionMotion({ ...rest, blob: body }, studio.motion, 710)
  assert.deepEqual(left.body, expected.blob)
  assert.deepEqual(left.gaze, expected.gaze)
})

test('reduced-motion poke retains the angry face without a shake sequence', () => {
  const definition = createDefaultDefinition()
  addPokeAnimation(definition)
  assert.equal(validateDefinition(definition).ok, true)
  const initial = sampleAnimation(definition, 'game-poked', 0, { reducedMotion: true }).pose
  for (const elapsed of [300, 700, 1200, 3000]) {
    assert.deepEqual(sampleAnimation(definition, 'game-poked', elapsed, { reducedMotion: true }).pose, initial)
    assert.deepEqual(applyPokeMotion(initial, elapsed, true), initial)
  }
})

test('card spring grows without overshoot, reverses continuously and settles at rest', () => {
  const spring = { value: 0, velocity: 0 }
  for (let index = 0; index < 7; index++) stepSpring(spring, 1, 1 / 60)
  assert.ok(spring.value > 0.5 && spring.value < 1)
  const previous = { ...spring }
  stepSpring(spring, 0, 0)
  assert.deepEqual(spring, previous)
  for (let index = 0; index < 100; index++) {
    stepSpring(spring, 0, 1 / 60)
    assert.ok(spring.value >= 0 && spring.value <= 1)
  }
  assert.deepEqual(spring, { value: 0, velocity: 0 })
})

test('card spring is stable at different refresh rates', () => {
  const sample = hz => {
    const spring = { value: 0, velocity: 0 }
    for (let index = 0; index < hz / 4; index++) stepSpring(spring, 1, 1 / hz)
    return spring.value
  }
  assert.ok(Math.abs(sample(60) - sample(120)) < 1e-10)
})

test('dock magnification pushes neighbours apart without changing card order or closing gaps', () => {
  const widths = [150, 180, 160, 130]
  for (let hovered = 0; hovered < widths.length; hovered++) {
    const dock = dockRow(widths, hovered)
    assert.equal(dock[hovered].hover, 1)
    for (let index = 1; index < widths.length; index++) {
      const extraLeft = widths[index - 1] * .16 * dock[index - 1].hover / 2
      const extraRight = widths[index] * .16 * dock[index].hover / 2
      assert.ok(Math.abs(dock[index].shift - dock[index - 1].shift - extraLeft - extraRight) < 1e-9)
    }
  }
})

test('disabled neighbours move aside but do not reserve space for nonexistent enlargement', () => {
  const dock = dockRow([180, 180, 180], 1, [false, true, true])
  assert.equal(dock[0].hover, 0)
  assert.ok(Math.abs(dock[1].shift - dock[0].shift - 180 * .16 / 2) < 1e-9)
})
