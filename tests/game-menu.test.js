import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

test('the menu keeps restart, the clinician guide, the symbol library and the volumes, and nothing else to set', async () => {
  const ui = await read('ui-preview-controls.js')
  for (const kept of ['Restart game', 'Clinician guide', '<legend>Symbol library</legend>', "['music', 'Music']", "['effects', 'Sound effects']"]) assert.ok(ui.includes(kept), kept)
  assert.equal(ui.match(/<fieldset/g).length, 1)
  assert.doesNotMatch(ui, /Character appearance|AAC board design|Read words aloud|role="switch"/)
  // A look or a silence chosen before those settings went must not come back from storage.
  const [main, skin, audio] = await Promise.all(['src/main.js', 'src/character-skin.js', 'src/audio.js'].map(read))
  assert.doesNotMatch(main + skin, /localStorage|character-skin-v1|board-design-v1/)
  assert.doesNotMatch(audio, /speech:/)
})

test('a volume goes down and up by 10% with two buttons, never by dragging', async () => {
  const [ui, css] = await Promise.all(['ui-preview-controls.js', 'ui-preview.css'].map(read))
  assert.doesNotMatch(ui, /type="range"/)
  assert.match(ui, /data-volume="\$\{key\}" data-step="-0\.1" aria-label="Turn \$\{name\.toLowerCase\(\)\} down"/)
  assert.match(ui, /data-volume="\$\{key\}" data-step="0\.1" aria-label="Turn \$\{name\.toLowerCase\(\)\} up"/)
  assert.match(ui, /audio\.set\(volume, audio\.settings\[volume\] \+ Number\(step\)\)/)
  // A button at its end stays in focus: losing the focus would close the menu.
  assert.match(ui, /button\.setAttribute\('aria-disabled'/)
  assert.doesNotMatch(ui, /button\.disabled = /)
  assert.match(css, /\.audio-level \{ --key: calc\(46 \* var\(--px\)\)/, 'large enough to press')
})

test('the menu panel keeps dark-theme guide links and a solid accessibility fallback', async () => {
  const css = await read('ui-preview.css')
  assert.match(css, /\.game-menu-panel\s*\{[^}]*color: #f3f6fa/)
  assert.match(css, /\.game-menu-panel \.clinical-notes\s*\{[^}]*--clinical-link: #e3ccf6/)
  assert.match(css, /\.game-menu-panel\s*\{[^}]*-webkit-backdrop-filter: blur\(8px\)/)
  assert.match(css, /\.game-menu-panel\s*\{ background: #102c3c;[^}]*backdrop-filter: none/)
  assert.doesNotMatch(css, /backdrop-filter:[^;]*(?:saturate|brightness)\(/)
})

test('the menu button turns its bars upright while the menu is open', async () => {
  const chrome = await read('ui-preview.css')
  assert.match(chrome, /\.game-menu-toggle\[aria-expanded="true"\] \.ui-icon \{ transform: rotate\(90deg\); \}/)
  assert.match(chrome, /\.game-menu-toggle \.ui-icon \{ transition: transform 260ms/)
  assert.match(chrome, /prefers-reduced-motion: reduce[\s\S]*\.game-menu-toggle \.ui-icon,[^}]*transition: none/)
  const ui = await read('ui-preview-controls.js')
  // Every way of closing reports the state the icon follows.
  assert.match(ui, /toggle\.setAttribute\('aria-expanded', String\(opening\)\)/)
  assert.match(ui, /const closeMenu = [\s\S]*?toggle\.setAttribute\('aria-expanded', 'false'\)/)
})
