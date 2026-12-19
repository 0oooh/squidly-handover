import test from 'node:test'
import assert from 'node:assert/strict'
import { attachObjectDiscovery, discoveries } from '../src/object-discovery.js'
import { challenges } from '../src/chapter-data.js'
import { soundFiles } from '../src/audio.js'

const setup = () => {
  const buttons = [], inspected = []
  let sync, allowed = true, disconnected = false
  const game = { dataset: { phase: 'ready', scene: 'opening' },
    querySelector: () => ({ append: button => buttons.push(button) }),
    ownerDocument: {
      createElement: () => Object.assign(new EventTarget(), { setAttribute() {}, remove() { this.removed = true } }),
      defaultView: { MutationObserver: class {
        constructor(callback) { sync = callback }
        observe() {}
        disconnect() { disconnected = true }
      } },
    },
  }
  const dispose = attachObjectDiscovery(game, { canInspect: () => allowed, inspect: item => inspected.push(item) })
  return { game, buttons, inspected, sync, dispose, block: () => { allowed = false }, disconnected: () => disconnected }
}

test('each discovery has shipped sound and only playable scene targets', () => {
  // Props answer only while a message is being built; a mini-game has the scene to itself.
  const scenes = new Set(challenges.filter(challenge => challenge.target).map(challenge => challenge.startScene))
  for (const item of discoveries) {
    assert.ok(soundFiles[item.sound])
    item.scenes.forEach(scene => assert.ok(scenes.has(scene), scene))
  }
})

test('only visible chapter props can be inspected; cinematic and busy states reject clicks', () => {
  const h = setup()
  assert.ok(h.buttons.every(button => button.hidden))
  h.game.dataset = { phase: 'play', scene: 'dark' }; h.sync()
  assert.equal(h.buttons[0].hidden, false)
  assert.ok(h.buttons.slice(1).every(button => button.hidden))
  h.buttons[0].dispatchEvent(new Event('click'))
  assert.deepEqual(h.inspected, [discoveries[0]])
  h.block(); h.buttons[0].dispatchEvent(new Event('click'))
  assert.equal(h.inspected.length, 1)
  h.game.dataset.phase = 'cinematic'
  h.buttons[0].dispatchEvent(new Event('click'))
  assert.equal(h.inspected.length, 1, 'phase guard works before observer delivery')
  h.sync()
  assert.ok(h.buttons.every(button => button.hidden))
  h.dispose()
  assert.equal(h.disconnected(), true)
  assert.ok(h.buttons.every(button => button.removed))
})

test('changing chapter hides old targets and preserves game data', () => {
  const h = setup()
  h.game.dataset = { phase: 'play', scene: 'chapter2-anchor' }; h.sync()
  assert.deepEqual(h.buttons.map(button => !button.hidden), [false, true, true, false, false, false])
  const before = { ...h.game.dataset }
  h.buttons[2].dispatchEvent(new Event('click'))
  assert.deepEqual(h.game.dataset, before)
  h.game.dataset.scene = 'chapter3-shell'; h.sync()
  assert.deepEqual(h.buttons.map(button => !button.hidden), [false, false, false, false, true, false])
  h.game.dataset.scene = 'chapter3-shell-open'; h.sync()
  assert.deepEqual(h.buttons.map(button => !button.hidden), [false, false, false, false, true, true])
})
