import test from 'node:test'
import assert from 'node:assert/strict'
import { lightAnchor } from '../src/light-anchor.js'

test('carried light stays on the actor during camera zoom, pan and embedded offsets', () => {
  for (const scale of [1, 1.05, 1.2]) {
    const world = { left: 35 - 840 * (scale - 1), top: 20 - 300 * (scale - 1), width: 1200 * scale, height: 660 * scale }
    const actor = { left: world.left + 680 * scale, top: world.top + 240 * scale, width: 120 * scale, height: 160 * scale }
    const point = lightAnchor(actor, world, 1200, 660)
    assert.ok(Math.abs(point.x - (680 + 120 * .78)) < .00001)
    assert.ok(Math.abs(point.y - (240 + 160 * .58)) < .00001)
  }
})
