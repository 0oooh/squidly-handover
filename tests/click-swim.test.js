import test from 'node:test'
import assert from 'node:assert/strict'
import { swimDestination } from '../src/click-swim.js'

test('free swimming stays before obstacles and above the AAC dock', () => {
  assert.deepEqual(swimDestination(900, 700, 1000, 800, 520, 1), { x: 550, y: 392 })
  assert.deepEqual(swimDestination(-50, -80, 1000, 800, 520, 2), { x: 120, y: 192 })
  assert.deepEqual(swimDestination(400, 300, 1000, 800, 520, 3), { x: 400, y: 300 })
})
