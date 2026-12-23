import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { appearanceForSkin } from '../src/character-skin.js'

test('game opts into the SVG skin without replacing pose and jelly motion adapters', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(main, /appearanceForSkin\('sketch'\)/)
  assert.match(main, /definition.appearance.renderMode = 'rigged-2d'/)
  assert.match(main, /mascot.set2DPointModifier\(jelly.deform\)/)
  assert.match(main, /attachCursorFollow\(mascot/)
  const build = await readFile(new URL('../scripts/build.mjs', import.meta.url), 'utf8')
  assert.match(build, /cp\(mascotRoot, join\(distRoot, 'mascot'\), \{ recursive: true \}\)/)
})

test('the game wears the sketch with sharp arms; the earlier looks stay for the character page', async () => {
  assert.equal(appearanceForSkin('sketch').tentacleTips, 'pointed')
  assert.deepEqual(appearanceForSkin('unknown'), appearanceForSkin('sketch'))
  // Same skin and colours: these differ only in the shape of the arms.
  for (const skin of ['round', 'tapered']) {
    assert.equal(appearanceForSkin(skin).tentacleTips, skin)
    assert.deepEqual({ ...appearanceForSkin(skin), tentacleTips: 'pointed' }, appearanceForSkin('sketch'))
  }
  const copy = appearanceForSkin('classic'); copy.bodyColor = '#ffffff'
  assert.equal(appearanceForSkin('classic').bodyColor, '#d7b2ec')
  const page = await readFile(new URL('../art/character.html', import.meta.url), 'utf8')
  assert.match(page, /appearanceForSkin\(e\.target\.value\)/)
})
