import test from 'node:test'
import assert from 'node:assert/strict'
import { playPropAction, propActionBeats } from '../src/prop-actions.js'

test('the gate rumbles before it opens; compass is collected before returning', async () => {
  for (const id of Object.keys(propActionBeats)) {
    const seen = []
    assert.equal(await playPropAction(id, { isCurrent: () => true, scene: name => seen.push(name), pose() {}, sound() {}, wait: async () => {} }), true)
    assert.deepEqual(seen, propActionBeats[id].map(beat => beat[0]))
  }
  assert.deepEqual(propActionBeats['open-echo-gate'].map(beat => beat[0]), ['chapter2-gate-rumble', 'chapter2-gate-opening', 'chapter2-gate-open'])
  assert.deepEqual(propActionBeats['open-echo-gate'].map(beat => beat[2]).filter(Boolean), ['gate-rumble'])
})
test('reset interrupts every pickup/placement beat without advancing the story', async () => {
  for (const [id, beats] of Object.entries(propActionBeats)) for (let stop = 1; stop <= beats.length; stop++) {
    let count = 0
    assert.equal(await playPropAction(id, { isCurrent: () => count < stop, scene() {}, pose() {}, sound() {}, wait: async () => { count++ } }), false)
    assert.equal(count, stop)
  }
})
