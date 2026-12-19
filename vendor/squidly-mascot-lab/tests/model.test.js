import test from 'node:test'
import assert from 'node:assert/strict'
import {
  STORAGE_KEY,
  createDefaultDefinition,
  createExpressionKey,
  loadDefinition,
  persistDefinition,
  validateDefinition,
} from '../src/model.js'

test('the default Squidly definition is complete and valid', () => {
  const definition = createDefaultDefinition()
  const result = validateDefinition(definition)

  assert.equal(result.ok, true)
  assert.equal(Object.keys(definition.expressions).length, 13)
  assert.equal(Object.keys(definition.animations).length, 11)
  assert.deepEqual(
    {
      bodyColor: definition.appearance.bodyColor,
      renderMode: definition.appearance.renderMode,
      eyeColor: definition.appearance.eyeColor,
      bodyWidth: definition.appearance.bodyWidth,
      bodyHeight: definition.appearance.bodyHeight,
      tentacleLength: definition.appearance.tentacleLength,
      tentacleWidth: definition.appearance.tentacleWidth,
      eyeWidth: definition.appearance.eyeWidth,
      eyeHeight: definition.appearance.eyeHeight,
      eyeSpacing: definition.appearance.eyeSpacing,
    },
    {
      bodyColor: '#d7b2ec',
      renderMode: 'projected-3d',
      eyeColor: '#32103d',
      bodyWidth: 220,
      bodyHeight: 270,
      tentacleLength: 104,
      tentacleWidth: 88,
      eyeWidth: 20,
      eyeHeight: 50,
      eyeSpacing: 35,
    },
  )
})

test('default definitions are independent clones', () => {
  const first = createDefaultDefinition()
  const second = createDefaultDefinition()
  first.expressions.neutral.pose.body.roll = 99

  assert.equal(second.expressions.neutral.pose.body.roll, 0)
})

test('validation rejects unknown expression references', () => {
  const definition = createDefaultDefinition()
  definition.animations.idle.steps[0].expression = 'missing-pose'

  const result = validateDefinition(definition)
  assert.equal(result.ok, false)
  assert.match(result.errors.join('\n'), /unknown expression/)
})

test('validation rejects unknown renderer modes', () => {
  const definition = createDefaultDefinition()
  definition.appearance.renderMode = 'generated-frames'

  const result = validateDefinition(definition)
  assert.equal(result.ok, false)
  assert.match(result.errors.join('\n'), /renderMode/)
})

test('storage falls back safely and persists valid definitions', () => {
  const values = new Map([[STORAGE_KEY, '{broken']])
  const storage = {
    getItem: key => values.get(key),
    setItem: (key, value) => values.set(key, value),
  }

  assert.equal(loadDefinition(storage).name, 'Squidly')
  const definition = createDefaultDefinition()
  definition.name = 'Squidly Guide'
  assert.equal(persistDefinition(definition, storage).ok, true)
  assert.equal(loadDefinition(storage).name, 'Squidly Guide')
})

test('new expression keys are stable and collision-free', () => {
  const definition = createDefaultDefinition()
  definition.expressions['gentle-copy'] = definition.expressions.gentle
  assert.equal(createExpressionKey(definition, 'Gentle copy'), 'gentle-copy-2')
})
