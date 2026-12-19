import test from 'node:test'
import assert from 'node:assert/strict'
import { createDefaultDefinition } from '../src/model.js'
import { createMascot } from '../src/runtime.js'
import { svgDocument } from './svg-document.js'

test('live skin replacement preserves the clock, paused state and custom deformations', t => {
  const raf = globalThis.requestAnimationFrame, caf = globalThis.cancelAnimationFrame
  globalThis.requestAnimationFrame = () => 1
  globalThis.cancelAnimationFrame = () => {}
  t.after(() => { globalThis.requestAnimationFrame = raf; globalThis.cancelAnimationFrame = caf })
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const host = { ownerDocument: svgDocument, replaceChildren(svg) { this.svg = svg } }
  const definition = createDefaultDefinition()
  definition.appearance.renderMode = 'rigged-2d'
  const mascot = createMascot(host, { definition, animation: 'idle', reducedMotion: false })
  let posed = 0, deformed = 0
  mascot.setPoseModifier(pose => { posed++; return pose })
  mascot.set2DPointModifier(point => { deformed++; return { ...point, x: point.x + 7 } })
  now = 4300
  const before = mascot.getState()
  mascot.setAppearance({ skin: 'sketch', bodyColor: '#ad73e3', bodyShade: '#874fc5' })
  assert.deepEqual(mascot.getState(), before)
  assert.equal(mascot.element, host.svg)
  assert.equal(host.svg.getAttribute('data-skin'), 'sketch')
  assert.ok(posed > 0 && deformed > 0)
  const pointedSvg = host.svg
  mascot.setAppearance({ tentacleTips: 'tapered' })
  assert.deepEqual(mascot.getState(), before)
  assert.equal(host.svg, pointedSvg, 'changing arm shape updates the existing rig')
  mascot.pause()
  const paused = mascot.getState()
  now = 8000
  mascot.setAppearance({ skin: 'classic', ...{ bodyColor: '#d7b2ec', bodyShade: '#d7b2ec' } })
  assert.deepEqual(mascot.getState(), paused)
  assert.equal(host.svg.getAttribute('data-skin'), undefined)
  assert.equal(definition.appearance.skin, undefined, 'caller-owned original remains recoverable')
  mascot.destroy()
})
