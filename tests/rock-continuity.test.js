import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chapters, cutscenes } from '../src/chapter-data.js'

const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8')
// Static CSS contract: collect the rock's scene rules in cascade order.
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
const rockStyle = scene => Object.assign({}, ...rules
  .filter(([, selectors]) => selectors.split(',').some(selector =>
    selector.trim() === '.obstacle-rock' || selector.trim().endsWith(`.game[data-scene="${scene}"] .obstacle-rock`)))
  .map(([, , body]) => Object.fromEntries([...body.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(([, key, value]) => [key, value.trim()]))))

test('the rock stays in place through arrival, GO CAVE and acquiring the light', () => {
  const scenes = [...cutscenes.opening, ...cutscenes['at-cave'], ...cutscenes.blocked].map(beat => beat.scene)
  for (const scene of new Set(scenes)) {
    assert.equal(rockStyle(scene).opacity, '1', scene)
    assert.equal(rockStyle(scene).transform, 'translateY(0) rotate(-8deg)', scene)
  }
  assert.equal(rockStyle('opening').transition, 'none')
})

test('only the move-rock success clears it; later scenes cannot roll it back onscreen', () => {
  const move = chapters[0].challenges.find(challenge => challenge.id === 'move-rock')
  assert.deepEqual(move.target, ['move', 'rock', 'away'])
  const offscreen = 'translate(100vw, 30px) rotate(58deg)'
  for (const scene of [move.successScene, 'entering', 'transition-dive', 'chapter2-arrival']) {
    assert.equal(rockStyle(scene).transform, offscreen, scene)
  }
  assert.equal(rockStyle('chapter2-arrival').opacity, '0')
  assert.ok(Number(rockStyle('opening')['z-index']) < 7, 'rock stays below the darkness/light layers')
})
