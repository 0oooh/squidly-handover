import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { appearanceForSkin, readCharacterSkin, createCharacterSkinControl, CHARACTER_SKIN_KEY } from '../src/character-skin.js'

test('game opts into the SVG skin without replacing pose and jelly motion adapters', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(main, /appearanceForSkin\(readCharacterSkin\(\)\)/)
  assert.match(main, /definition.appearance.renderMode = 'rigged-2d'/)
  assert.match(main, /mascot.set2DPointModifier\(jelly.deform\)/)
  assert.match(main, /attachCursorFollow\(mascot/)
  const build = await readFile(new URL('../scripts/build.mjs', import.meta.url), 'utf8')
  assert.match(build, /cp\(mascotRoot, join\(distRoot, 'mascot'\), \{ recursive: true \}\)/)
})

test('skin preference defaults to new, persists original and tolerates unavailable storage', () => {
  const saved = new Map(), storage = { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) }
  const updates = [], mascot = { setAppearance: appearance => updates.push(appearance) }
  assert.equal(readCharacterSkin(storage), 'sketch')
  const control = createCharacterSkinControl(mascot, 'sketch', storage)
  assert.equal(control.set('classic'), 'classic')
  assert.deepEqual(updates[0], { skin: 'classic', bodyColor: '#d7b2ec', bodyShade: '#d7b2ec', eyeColor: '#32103d' })
  assert.equal(readCharacterSkin(storage), 'classic')
  assert.equal(saved.get(CHARACTER_SKIN_KEY), 'classic')
  control.set('classic'); control.set('unknown')
  assert.equal(updates.length, 1)
  control.set('sketch')
  assert.equal(readCharacterSkin(storage), 'sketch')
  const blocked = { getItem() { throw new Error() }, setItem() { throw new Error() } }
  assert.equal(readCharacterSkin(blocked), 'sketch')
  assert.equal(createCharacterSkinControl(mascot, 'sketch', blocked).set('classic'), 'classic')
  const copy = appearanceForSkin('classic'); copy.bodyColor = '#ffffff'
  assert.equal(appearanceForSkin('classic').bodyColor, '#d7b2ec')
})

test('the sketch now has sharp arms; the rounded ones stay selectable to compare', () => {
  const saved = new Map(), storage = { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) }
  const updates = [], mascot = { setAppearance: appearance => updates.push(appearance) }
  assert.equal(appearanceForSkin('sketch').tentacleTips, 'pointed')
  assert.equal(appearanceForSkin('unknown').tentacleTips, 'pointed')
  // Same skin and colours: switching only reshapes the arms, with no rebuild.
  assert.deepEqual({ ...appearanceForSkin('round'), tentacleTips: 'pointed' }, appearanceForSkin('sketch'))
  const control = createCharacterSkinControl(mascot, 'sketch', storage)
  assert.equal(control.set('round'), 'round')
  assert.equal(updates[0].tentacleTips, 'round')
  assert.equal(readCharacterSkin(storage), 'round')
  // A choice saved before this option existed still opens the current sketch.
  saved.set(CHARACTER_SKIN_KEY, 'sketch')
  assert.equal(appearanceForSkin(readCharacterSkin(storage)).tentacleTips, 'pointed')
  assert.equal(control.set('tapered'), 'tapered')
  assert.equal(updates.at(-1).tentacleTips, 'tapered')
  assert.equal(readCharacterSkin(storage), 'tapered')
  assert.deepEqual({ ...appearanceForSkin('tapered'), tentacleTips: 'pointed' }, appearanceForSkin('sketch'))
  assert.equal(control.set('sketch'), 'sketch', 'the previous pointed shape remains available')
})

test('both skins are reachable from ordinary settings without a developer URL', async () => {
  const ui = await readFile(new URL('../ui-preview-controls.js', import.meta.url), 'utf8')
  assert.match(ui, /<legend>Character appearance<\/legend>/)
  assert.match(ui, /name="character-skin" value="classic"/)
  assert.match(ui, /name="character-skin" value="sketch"/)
  assert.match(ui, /name="character-skin" value="round"/)
  assert.match(ui, /name="character-skin" value="tapered"/)
  assert.match(ui, /input.checked = input.value === characterSkin.value/)
  assert.match(ui, /characterSkin.set\(input.value\)/)
})
