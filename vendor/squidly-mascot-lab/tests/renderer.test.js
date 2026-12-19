import test from 'node:test'
import assert from 'node:assert/strict'
import { createDefaultDefinition } from '../src/model.js'
import { buildMascotScene } from '../src/renderer.js'

test('renderer builds one seamless body with three long tentacles', () => {
  const definition = createDefaultDefinition()
  const scene = buildMascotScene(
    definition.appearance,
    definition.expressions.playful.pose,
  )

  assert.equal(scene.tentacles.length, 3)
  assert.equal(scene.eyes.length, 2)
  assert.ok(scene.tentacles.every(path => path.startsWith('M ') && path.endsWith('Z')))
  assert.doesNotMatch(JSON.stringify(scene), /NaN|Infinity|undefined/)
})

test('left and right eyes retain independent expression acting', () => {
  const definition = createDefaultDefinition()
  const scene = buildMascotScene(
    definition.appearance,
    definition.expressions.skeptical.pose,
  )

  assert.notEqual(scene.eyes[0].height, scene.eyes[1].height)
  assert.notEqual(scene.eyes[0].path, scene.eyes[1].path)
})

test('yaw compresses the face while shifting it in depth', () => {
  const definition = createDefaultDefinition()
  const neutral = buildMascotScene(definition.appearance, definition.expressions.neutral.pose)
  const turned = buildMascotScene(definition.appearance, definition.expressions.proud.pose)
  const neutralDistance = neutral.eyes[1].x - neutral.eyes[0].x
  const turnedDistance = turned.eyes[1].x - turned.eyes[0].x

  assert.ok(turnedDistance < neutralDistance)
  assert.notEqual(neutral.body, turned.body)
})

test('rigged 2D keeps the same Squidly parts and expression data', () => {
  const definition = createDefaultDefinition()
  const projected = buildMascotScene(
    definition.appearance,
    definition.expressions.neutral.pose,
  )
  definition.appearance.renderMode = 'rigged-2d'
  const rigged = buildMascotScene(
    definition.appearance,
    definition.expressions.neutral.pose,
  )

  assert.equal(rigged.tentacles.length, 3)
  assert.equal(rigged.eyes.length, 2)
  assert.doesNotMatch(JSON.stringify(rigged), /NaN|Infinity|undefined/)
  assert.equal(rigged.colors.body, projected.colors.body)
  assert.equal(rigged.colors.eye, projected.colors.eye)
  assert.equal(rigged.body, projected.body)
  assert.ok(Math.abs(rigged.eyes[0].width - projected.eyes[0].width) < 0.2)
  assert.ok(Math.abs(rigged.eyes[0].height - projected.eyes[0].height) < 0.2)
})

test('optional 2D deformation is identity by default and does not change projected mode', () => {
  const { appearance, expressions } = createDefaultDefinition()
  for (const mode of ['rigged-2d', 'projected-3d']) {
    appearance.renderMode = mode
    const original = buildMascotScene(appearance, expressions.neutral.pose)
    assert.deepEqual(buildMascotScene(appearance, expressions.neutral.pose, point => point), original)
    if (mode === 'projected-3d') assert.deepEqual(buildMascotScene(appearance, expressions.neutral.pose, point => ({ ...point, y: point.y + 50 })), original)
  }
})

test('2D modifier affects outline paths, not the stored pose or scene shadow', () => {
  const { appearance, expressions } = createDefaultDefinition()
  appearance.renderMode = 'rigged-2d'
  const pose = expressions.neutral.pose, saved = structuredClone(pose)
  const original = buildMascotScene(appearance, pose)
  const changed = buildMascotScene(appearance, pose, point => point.y > 330 ? { ...point, y: point.y + 30 } : point)
  assert.notDeepEqual(changed.tentacles, original.tentacles)
  assert.deepEqual(changed.eyes, original.eyes)
  assert.deepEqual(changed.shadow, original.shadow)
  assert.deepEqual(pose, saved)
  assert.doesNotMatch(JSON.stringify(changed), /NaN|Infinity/)
})
