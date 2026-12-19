import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('direct and embedded dialogue use the same centred chevron regardless of the action label', async () => {
  const [game, wrapper, main, css] = await Promise.all(['index.html', 'ui-preview.html', 'src/main.js', 'styles.css']
    .map(path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')))
  const button = game.match(/<button [^>]*id="continue-button"[^>]*>[\s\S]*?<\/button>/)[0]
  assert.match(button, /aria-label="Continue"/)
  assert.match(button, /<svg width="24" height="24" viewBox="0 0 24 24"/)
  assert.match(button, /M8 4l8 8-8 8/)
  assert.match(css, /\.continue-button \{[^}]*place-items: center;/)
  assert.match(main, /continueButton\.setAttribute\('aria-label', buttonLabel\)/)
  assert.doesNotMatch(wrapper, /#continue-button/)
})

test('the production build includes the approved presentation and keeps the game iframe separate', async () => {
  const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
  const [build, presentation, game] = await Promise.all([read('scripts/build.mjs'), read('ui-preview.html'), read('index.html')])
  assert.match(build, /'index\.html'\), join\(distRoot, 'game\.html'\)/)
  for (const path of ['ui-preview.css', 'ui-preview-controls.js']) {
    assert.ok(build.includes(`cp(join(projectRoot, '${path}'), join(distRoot, '${path}'))`))
    // Both direct local play and the deployed iframe get exactly one menu.
    assert.equal(game.split(`"./${path}"`).length, 2)
    assert.ok(!presentation.includes(`'./${path}'`))
  }
  // A source template change must not silently turn the published iframe recursive.
  assert.equal(presentation.split("frame.src = './index.html'").length, 2)
  assert.ok(build.includes(`.replace("frame.src = './index.html'", "frame.src = './game.html'")`))
  assert.match(build, /writeFile\(join\(distRoot, 'index\.html'\), presentation\)/)
})

test('the game entry loads the clinician and settings menu, not just the preview wrapper', async () => {
  const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
  const [game, controls, css] = await Promise.all([read('index.html'), read('ui-preview-controls.js'), read('ui-preview.css')])
  assert.match(game, /<script type="module" src="\.\/ui-preview-controls.js"><\/script>/)
  for (const id of ['game-menu-toggle', 'clinician-toggle', 'speech-toggle', 'music-volume', 'effects-volume']) {
    assert.ok(controls.includes(`id="${id}"`))
  }
  assert.match(controls, /panel.prepend\(restart\)/)
  assert.match(controls, /createMenuMotion\(panel, guide, guideContent/)
  assert.match(css, /\.game-menu\s*\{[^}]*z-index: 100/)
})
