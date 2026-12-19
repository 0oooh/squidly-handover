import test from 'node:test'
import assert from 'node:assert/strict'
import { attachJourneyArtToggle, journeyDevEnabled } from '../src/journey-dev.js'

test('art comparison requires an explicit local development flag', () => {
  for (const hostname of ['localhost', '127.0.0.1', '[::1]']) {
    assert.equal(journeyDevEnabled({ hostname, search: '?dev=1' }), true)
    assert.equal(journeyDevEnabled({ hostname, search: '' }), false)
    assert.equal(journeyDevEnabled({ hostname, search: '?dev=0' }), false)
  }
  assert.equal(journeyDevEnabled({ hostname: 'squidly-guide-me-home.vercel.app', search: '?dev=1' }), false)
})

const setup = () => {
  let change, resolve, reject
  const status = {}, radio = {}, images = []
  const ready = new Promise((a, b) => { resolve = a; reject = b })
  const controls = {
    addEventListener(_, callback) { change = callback },
    querySelector(selector) { return selector === '[role="status"]' ? status : radio },
  }
  const world = { style: { transform: 'unchanged camera' }, prepend(image) { images.push(image) } }
  const dialog = {
    dataset: {}, append() {}, querySelector() { return world },
    ownerDocument: { createElement(tag) { return tag === 'fieldset' ? controls : { style: {}, decode: () => ready } } },
  }
  attachJourneyArtToggle(dialog)
  return { dialog, world, status, radio, images, resolve, reject, change: value => change({ target: { value } }) }
}

test('paper is lazy loaded and changing art leaves the camera alone', async () => {
  const t = setup()
  assert.equal(t.images.length, 0)
  const loading = t.change('paper')
  assert.equal(t.images.length, 2)
  assert.equal(t.dialog.dataset.art, undefined)
  t.resolve(); await loading
  assert.equal(t.dialog.dataset.art, 'paper')
  assert.equal(t.world.style.transform, 'unchanged camera')
  await t.change('vector'); await t.change('paper')
  assert.equal(t.images.length, 2)
  assert.equal(t.dialog.dataset.art, 'paper')
})

test('late paper load cannot undo a newer Vector selection', async () => {
  const t = setup()
  const loading = t.change('paper')
  await t.change('vector')
  t.resolve(); await loading
  assert.equal(t.dialog.dataset.art, 'vector')
})

test('failed paper load retains the working map and reports the error', async () => {
  const t = setup()
  const loading = t.change('paper')
  t.reject(new Error('unavailable')); await loading
  assert.equal(t.dialog.dataset.art, 'vector')
  assert.equal(t.radio.checked, true)
  assert.equal(t.status.textContent, 'Paper image unavailable')
})
