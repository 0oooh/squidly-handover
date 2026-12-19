// Shared game UI, loaded directly by the game at every entry point.
import { chapters } from './src/chapter-data.js'
import { stepSpring, dockRow } from './src/spring.js'
import { createMenuMotion } from './src/menu-motion.js'
import { audio, speech, characterSkin, symbolSet, voiceReady } from './src/main.js'
import { attachBoardDesign } from './src/board-design.js'
import { symbolSets } from './src/card-art.js'
import { symbolSetCoverage } from './src/symbol-set.js'
import { clinicalNotesHTML } from './src/clinical-notes.js'

const game = document.querySelector('#game')
const icon = path => `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
const menu = document.createElement('div')
menu.className = 'game-menu'
menu.innerHTML = `
  <button class="game-menu-toggle" id="game-menu-toggle" type="button" aria-label="Game menu" aria-expanded="false" aria-controls="game-menu-panel">
    ${icon('<path d="M5 6h14M5 12h14M5 18h14"/>')}
  </button>
  <div class="game-menu-panel" id="game-menu-panel" hidden>
    <button class="game-menu-item" id="clinician-toggle" type="button" aria-expanded="false" aria-controls="clinician-guide">
      ${icon('<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.01"/>')}
      <span>Clinician guide</span>
      ${icon('<path d="m8 10 4 4 4-4"/>')}
    </button>
    <section class="clinician-guide" id="clinician-guide" aria-labelledby="clinician-toggle" hidden>
      <div class="clinician-guide-content"></div>
    </section>
    <fieldset class="character-skin-settings">
      <legend>Character appearance</legend>
      <div class="character-skin-options">
        <label><input type="radio" name="character-skin" value="classic" /><span>Original</span></label>
        <label><input type="radio" name="character-skin" value="sketch" /><span>New sketch</span></label>
        <label><input type="radio" name="character-skin" value="round" /><span>Round arms</span></label>
        <label><input type="radio" name="character-skin" value="tapered" /><span>Tapered arms</span></label>
      </div>
    </fieldset>
    <fieldset class="character-skin-settings board-design-settings">
      <legend>AAC board design</legend>
      <div class="character-skin-options board-design-options">
        <label><input type="radio" name="board-design" value="glass" /><span class="board-swatch board-swatch-glass" aria-hidden="true"></span><span>Glass</span></label>
        <label><input type="radio" name="board-design" value="map" /><span class="board-swatch board-swatch-map" aria-hidden="true"></span><span>Map</span></label>
        <label><input type="radio" name="board-design" value="scroll" /><span class="board-swatch board-swatch-scroll" aria-hidden="true"></span><span>Scroll</span></label>
      </div>
    </fieldset>
    <fieldset class="character-skin-settings symbol-set-settings">
      <legend>Symbol library</legend>
      <div class="character-skin-options symbol-set-options">
        ${symbolSets.map(set => {
          const { covered, total } = symbolSetCoverage(set.id)
          const note = !covered ? 'Not added yet' : covered < total ? `${covered} of ${total} cards` : `All ${total} cards`
          return `<label title="${set.about}"><input type="radio" name="symbol-set" value="${set.id}"${covered ? '' : ' disabled'} /><span>${set.name}<small>${note}</small></span></label>`
        }).join('')}
      </div>
    </fieldset>
    <div class="audio-settings">
      <button class="game-menu-item" id="speech-toggle" type="button" role="switch" aria-checked="true" aria-labelledby="speech-label" aria-describedby="speech-description">
        ${icon('<path d="M11 5 6 9H3v6h3l5 4V5Zm4 3a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>')}
        <span><span id="speech-label">Read words aloud</span><small id="speech-description">Cards, instructions and dialogue</small></span>
        <span class="setting-switch" aria-hidden="true"></span>
      </button>
      <label class="audio-level" for="music-volume"><span>Music</span><output id="music-level" for="music-volume"></output>
        <input id="music-volume" type="range" min="0" max="100" step="1" />
      </label>
      <label class="audio-level" for="effects-volume"><span>Sound effects</span><output id="effects-level" for="effects-volume"></output>
        <input id="effects-volume" type="range" min="0" max="100" step="1" />
      </label>
      <p class="audio-notice" id="audio-notice" role="status" hidden></p>
      <p class="audio-credit">Music: Cleyton Kauffman, isaiah658 &amp; Spring Spring. SFX: Kenney.<br><a href="./public/audio/CREDITS.md" target="_blank" rel="noopener">Audio credits ↗</a></p>
    </div>
  </div>
`
game.append(menu)

const toggle = menu.querySelector('#game-menu-toggle')
const panel = menu.querySelector('#game-menu-panel')
for (const input of panel.querySelectorAll('input[name="character-skin"]')) {
  input.checked = input.value === characterSkin.value
  input.addEventListener('change', () => { if (input.checked) characterSkin.set(input.value) })
}
attachBoardDesign(document.querySelector('.aac-console'), panel)
// Recorded voices are AI-generated: say so where the other audio is credited.
voiceReady.then(manifest => {
  if (!manifest) return
  const credit = menu.querySelector('.audio-credit')
  credit.insertBefore(document.createTextNode(` Voice: AI-generated${{ elevenlabs: ' (ElevenLabs)', kokoro: ' (Kokoro)' }[manifest.provider] ?? ''}.`), credit.querySelector('br'))
})
for (const input of panel.querySelectorAll('input[name="symbol-set"]')) {
  input.checked = input.value === symbolSet.value
  input.addEventListener('change', () => { if (input.checked) symbolSet.set(input.value) })
}
const guideToggle = menu.querySelector('#clinician-toggle')
const guide = menu.querySelector('#clinician-guide')
const guideContent = guide.querySelector('.clinician-guide-content')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const menuMotion = createMenuMotion(panel, guide, guideContent, reducedMotion)
// Nested evidence disclosures change the measured guide height after opening.
guideContent.addEventListener('toggle', () => menuMotion.refresh(), true)
const speechToggle = menu.querySelector('#speech-toggle')
speechToggle.disabled = !speech.supported
if (!speech.supported) menu.querySelector('#speech-description').textContent = 'Speech is unavailable in this browser'
speechToggle.addEventListener('click', () => audio.set('speech', !audio.settings.speech))
for (const key of ['music', 'effects']) {
  menu.querySelector(`#${key}-volume`).addEventListener('input', event => audio.set(key, Number(event.target.value) / 100))
}
audio.subscribe((settings, error) => {
  speechToggle.setAttribute('aria-checked', String(settings.speech && speech.supported))
  for (const key of ['music', 'effects']) {
    const percent = Math.round(settings[key] * 100)
    const label = percent ? `${percent}%` : 'Off'
    menu.querySelector(`#${key}-volume`).value = percent
    menu.querySelector(`#${key}-volume`).setAttribute('aria-valuetext', label)
    menu.querySelector(`#${key}-level`).value = label
  }
  const notice = menu.querySelector('#audio-notice')
  notice.hidden = !error
  notice.textContent = error
})
// Move, don't clone: retain the game's existing reset listener and state handling.
const restart = document.querySelector('#restart-button')
restart.className = 'game-menu-item'
restart.removeAttribute('aria-label')
restart.title = 'Restart from Chapter 1'
restart.innerHTML = `${icon('<path d="M20 7v5h-5M20 12a8 8 0 1 0-2.3 5.7"/>')}<span>Restart game<small>Clear progress and start at Chapter 1</small></span>`
panel.prepend(restart)

const renderGuide = () => {
  const chapter = chapters.find(item => item.number === Number(game.dataset.chapter)) ?? chapters[0]
  guideContent.innerHTML = `
    <p class="guide-chapter">Chapter ${chapter.number}: ${chapter.title}</p>
    ${clinicalNotesHTML(chapter.number - 1)}
  `
}

const closeMenu = (returnFocus = false) => {
  toggle.setAttribute('aria-expanded', 'false')
  if (returnFocus) toggle.focus()
  menuMotion.setMenuOpen(false)
}
toggle.addEventListener('click', () => {
  const opening = !menuMotion.menuOpen
  toggle.setAttribute('aria-expanded', String(opening))
  if (opening) {
    stopInteraction()
    releasePress()
    renderGuide()
  }
  menuMotion.setMenuOpen(opening)
})
guideToggle.addEventListener('click', () => {
  const opening = !menuMotion.guideOpen
  if (opening) renderGuide()
  guideToggle.setAttribute('aria-expanded', String(opening))
  menuMotion.setGuideOpen(opening)
})
restart.addEventListener('click', () => closeMenu(true))
document.addEventListener('pointerdown', event => {
  if (!menu.contains(event.target)) closeMenu()
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuMotion.menuOpen) {
    event.preventDefault()
    closeMenu(true)
  }
})
menu.addEventListener('focusout', event => {
  if (!menu.contains(event.relatedTarget)) closeMenu()
})
// Keep the displayed chapter stable while reading; refresh on the next opening.

const hoverAvailable = matchMedia('(any-hover: hover)')
const grid = document.querySelector('#aac-grid')
const clamp = value => Math.max(-1, Math.min(1, value))
let tiltedCard = null
let pressedCard = null
let pressedPointerId = null
let dragging = false
const cardSprings = new Map()
const cardAxes = ['hover', 'x', 'y', 'shift']
let cardFrame = 0
let lastCardFrame = 0

const animateCards = timestamp => {
  const dt = lastCardFrame ? (timestamp - lastCardFrame) / 1000 : 1 / 60
  lastCardFrame = timestamp
  for (const [card, motion] of cardSprings) {
    if (!card.isConnected) { cardSprings.delete(card); continue }
    for (const axis of cardAxes) stepSpring(motion[axis], motion.target[axis], dt)
    card.style.setProperty('--card-hover', motion.hover.value)
    card.style.setProperty('--card-shift', `${motion.shift.value}px`)
    card.style.setProperty('--tilt-x', `${motion.x.value}deg`)
    card.style.setProperty('--tilt-y', `${motion.y.value}deg`)
    if (cardAxes.every(axis => motion[axis].velocity === 0 && motion[axis].value === 0)) {
      for (const property of ['--card-hover', '--card-shift', '--tilt-x', '--tilt-y']) card.style.removeProperty(property)
      cardSprings.delete(card)
    }
  }
  const moving = [...cardSprings.values()].some(motion => cardAxes.some(axis => motion[axis].velocity !== 0 || motion[axis].value !== motion.target[axis]))
  cardFrame = moving ? requestAnimationFrame(animateCards) : 0
  if (!moving) lastCardFrame = 0
}

const moveCard = (card, hover, x = 0, y = 0, shift = 0) => {
  if (!card) return
  if (!cardSprings.has(card)) cardSprings.set(card, {
    ...Object.fromEntries(cardAxes.map(axis => [axis, { value: 0, velocity: 0 }])), target: {},
  })
  cardSprings.get(card).target = { hover, x, y, shift }
  if (!cardFrame) cardFrame = requestAnimationFrame(animateCards)
}

const resetTilt = () => {
  for (const card of cardSprings.keys()) moveCard(card, 0)
  tiltedCard?.classList.remove('is-pointer-hovered')
  tiltedCard = null
}
const stopInteraction = () => {
  resetTilt()
}
const releasePress = event => {
  if (event && event.pointerId !== pressedPointerId) return
  if (!pressedCard) return
  pressedCard?.classList.remove('is-pointer-pressed')
  pressedCard = null
  pressedPointerId = null
  stopInteraction()
}
document.addEventListener('pointermove', event => {
  if (pressedCard?.classList.contains('is-dragging')) releasePress()
  if (pressedCard && event.buttons && !dragging) return
  if (event.pointerType !== 'mouse' || !hoverAvailable.matches || reducedMotion.matches || dragging || event.buttons) {
    stopInteraction()
    return
  }
  const card = event.target.closest('#aac-grid .aac-cell:not(:disabled)')
  if (card !== tiltedCard) resetTilt()
  if (!card || !panel.hidden || game.dataset.phase !== 'play') {
    resetTilt()
    return
  }
  // The chapter AAC board keeps stable cell positions and hit targets.
  if (grid.classList.contains('fixed-aac-board')) { resetTilt(); return }
  tiltedCard = card
  // Untransformed layout coordinates avoid feeding the animated size back into the tilt.
  const gridRect = grid.getBoundingClientRect()
  const left = gridRect.left + card.offsetLeft - grid.scrollLeft
  const top = gridRect.top + card.offsetTop - grid.scrollTop
  const row = [...grid.children].filter(item => Math.abs(item.offsetTop - card.offsetTop) < 4)
  const dock = dockRow(row.map(item => item.offsetWidth), row.indexOf(card), row.map(item => !item.disabled))
  row.forEach((item, index) => moveCard(item, dock[index].hover,
    item === card ? -clamp((event.clientY - top) / card.offsetHeight * 2 - 1) * 3 : 0,
    item === card ? clamp((event.clientX - left) / card.offsetWidth * 2 - 1) * 3 : 0,
    dock[index].shift))
  card.classList.add('is-pointer-hovered')
}, { passive: true })
document.addEventListener('pointerdown', event => {
  if (!event.isPrimary) return
  releasePress()
  if (event.button !== 0 || !panel.hidden || game.dataset.phase !== 'play') { stopInteraction(); return }
  pressedCard = event.target.closest('#aac-grid .aac-cell:not(:disabled)')
  if (!pressedCard) { stopInteraction(); return }
  pressedPointerId = event.pointerId
  // Hold the visible size/hit target until release or drag, including near enlarged edges.
  for (const motion of cardSprings.values()) {
    for (const axis of cardAxes) {
      motion.target[axis] = motion[axis].value
      motion[axis].velocity = 0
    }
  }
  pressedCard.classList.add('is-pointer-pressed')
}, { passive: true })
document.addEventListener('pointerup', releasePress, { passive: true })
document.addEventListener('pointercancel', releasePress, { passive: true })
document.documentElement.addEventListener('pointerleave', () => { stopInteraction(); releasePress() })
grid.addEventListener('pointerleave', resetTilt)
document.addEventListener('dragstart', () => { dragging = true; stopInteraction(); releasePress() })
document.addEventListener('dragend', () => { dragging = false; stopInteraction() })
document.addEventListener('drop', () => { dragging = false; stopInteraction() })
window.addEventListener('blur', () => { dragging = false; stopInteraction(); releasePress() })
document.addEventListener('visibilitychange', () => { stopInteraction(); releasePress() })
reducedMotion.addEventListener('change', stopInteraction)
hoverAvailable.addEventListener('change', stopInteraction)
grid.addEventListener('scroll', stopInteraction, { passive: true })
window.addEventListener('resize', stopInteraction)
new MutationObserver(() => { stopInteraction(); releasePress() })
  .observe(game, { attributes: true, attributeFilter: ['data-phase'] })
new MutationObserver(() => {
  stopInteraction()
  releasePress()
  for (const card of cardSprings.keys()) if (!card.isConnected) cardSprings.delete(card)
}).observe(grid, { childList: true })
