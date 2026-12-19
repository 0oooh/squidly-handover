import test from 'node:test'
import assert from 'node:assert/strict'
import { playRockAction } from '../src/rock-action.js'

test('rock only moves after approach and contact, then camera returns to play', async () => {
  const scenes = [], effects = []
  await playRockAction({ isCurrent: () => true, scene: s => scenes.push(s), pose() {}, sound: s => effects.push(s), wait: async () => {} })
  assert.deepEqual(scenes, ['rock-approach', 'rock-brace', 'rock-push', 'rock-release', 'clear'])
  assert.deepEqual(effects, ['swim', 'rock'])
})
test('restart cancels every possible pending rock beat', async () => {
  for (let stop = 1; stop <= 5; stop++) {
    let count = 0
    const scenes = []
    const result = await playRockAction({ isCurrent: () => count < stop, scene: s => scenes.push(s), pose() {}, sound() {}, wait: async () => { count++ } })
    assert.equal(result, false)
    assert.equal(scenes.length, stop)
  }
})
