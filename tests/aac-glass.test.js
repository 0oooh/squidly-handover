import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const css = await readFile(new URL('../src/aac-board.css', import.meta.url), 'utf8')

test('glass samples the scene during sheet entry instead of an opacity-isolated ancestor', () => {
  const entrance = css.slice(css.indexOf('@keyframes aac-sheet-enter'), css.indexOf('#game .message-row'))
  assert.doesNotMatch(entrance, /\bopacity\s*:/)
  assert.match(entrance, /translateY/)
  assert.match(css, /#game \.message-hud\s*\{[^}]*background: none/)
})

test('only the console receives glass, with standard and WebKit paths and solid fallbacks', () => {
  assert.match(css, /@supports[\s\S]*-webkit-backdrop-filter: blur\(8px\)/)
  assert.match(css, /backdrop-filter: blur\(8px\);/)
  assert.doesNotMatch(css, /backdrop-filter:[^;]*(?:saturate|brightness)\(/)
  assert.doesNotMatch(css, /rgb\(10 30 47 \/ 46%\)/)
  assert.match(css, /prefers-reduced-transparency: reduce[\s\S]*background: #102c3c;[\s\S]*backdrop-filter: none/)
  assert.match(css, /aac-console:is\(\[data-design="map"\], \[data-design="scroll"\]\)\s*\{[^}]*backdrop-filter: none/)
})

test('settings glass keeps dark-theme guide links, controls and solid accessibility fallback', async () => {
  const chrome = await readFile(new URL('../ui-preview.css', import.meta.url), 'utf8')
  assert.match(chrome, /\.game-menu-panel\s*\{[^}]*color: #f3f6fa/)
  assert.match(chrome, /\.game-menu-panel \.clinical-notes\s*\{[^}]*--clinical-link: #e3ccf6/)
  assert.match(chrome, /\.audio-level input\s*\{[^}]*color-scheme: dark/)
  assert.match(chrome, /\.game-menu-panel\s*\{[^}]*-webkit-backdrop-filter: blur\(8px\)/)
  assert.match(chrome, /\.game-menu-panel\s*\{ background: #102c3c;[^}]*backdrop-filter: none/)
  assert.doesNotMatch(chrome, /backdrop-filter:[^;]*(?:saturate|brightness)\(/)
})

test('the menu button turns its bars upright while the menu is open', async () => {
  const chrome = await readFile(new URL('../ui-preview.css', import.meta.url), 'utf8')
  assert.match(chrome, /\.game-menu-toggle\[aria-expanded="true"\] \.ui-icon \{ transform: rotate\(90deg\); \}/)
  assert.match(chrome, /\.game-menu-toggle \.ui-icon \{ transition: transform 260ms/)
  assert.match(chrome, /prefers-reduced-motion: reduce[\s\S]*\.game-menu-toggle \.ui-icon,[^}]*transition: none/)
  const ui = await readFile(new URL('../ui-preview-controls.js', import.meta.url), 'utf8')
  // Every way of closing reports the state the icon follows.
  assert.match(ui, /toggle\.setAttribute\('aria-expanded', String\(opening\)\)/)
  assert.match(ui, /const closeMenu = [\s\S]*?toggle\.setAttribute\('aria-expanded', 'false'\)/)
})
