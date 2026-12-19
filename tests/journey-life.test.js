import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { habitatInView, attachJourneyLife } from '../src/journey-life.js'
import { journeyArtwork } from '../src/journey-art.js'
import { createJourneyLayout } from '../src/journey-layout.js'
import { journeySnapshot } from '../src/journey-data.js'

const layout = createJourneyLayout(journeySnapshot(0, 0).stops)

test('ambient habitats are culled against the same transform used by the camera', () => {
  const camera = { x: 0, y: 0, scale: 1 }
  assert.equal(habitatInView(layout.sections[0], camera, 1200, 800), true)
  assert.equal(habitatInView(layout.sections.at(-1), camera, 1200, 800), false)
  assert.equal(habitatInView(layout.sections[0], { ...camera, y: -2000 }, 1200, 800), false)
  const all = { x: 0, y: 100, scale: 1200 / layout.size.width }
  assert.ok(layout.sections.every(section => habitatInView(section, all, 1200, 800)))
})

test('camera paints and document visibility control life without a second frame loop', () => {
  const habitats = layout.sections.map(() => ({ dataset: {} }))
  const events = {}
  const doc = { hidden: false, addEventListener: (name, fn) => { events[name] = fn } }
  const dialog = { ownerDocument: doc, dataset: {}, querySelectorAll: () => habitats }
  const life = attachJourneyLife(dialog, { clientWidth: 1200, clientHeight: 800 }, layout)
  assert.equal(dialog.dataset.lifePaused, 'false')
  life.paint({ x: 0, y: 0, scale: 1 })
  assert.equal(habitats[0].dataset.inView, 'true')
  assert.equal(habitats.at(-1).dataset.inView, 'false')
  doc.hidden = true; events.visibilitychange()
  assert.equal(dialog.dataset.lifePaused, 'true')
  doc.hidden = false; events.visibilitychange()
  assert.equal(dialog.dataset.lifePaused, 'false')
})

test('motion stays in local SVG groups and stops for closed, archived and reduced-motion maps', async () => {
  const art = journeyArtwork(layout)
  for (const kind of ['sway', 'float', 'glide', 'school']) assert.ok(art.includes(`map-life-${kind}`))
  assert.equal((art.match(/map-life-school/g) ?? []).length, 5)
  assert.match(art, /transform="translate\([^"]+\) scale\([^"]+\)"><g class="map-life/)
  const css = await readFile(new URL('../src/journey-map.css', import.meta.url), 'utf8')
  assert.match(css, /\.map-life \{[^}]*animation-play-state: paused/)
  assert.match(css, /\.journey-map\[open\]:not\(\[data-art="paper"\]\):not\(\[data-life-paused="true"\]\)/)
  assert.match(css, /prefers-reduced-motion: reduce\)\s*\{\s*\.map-life \{ animation: none; \}/)
})
