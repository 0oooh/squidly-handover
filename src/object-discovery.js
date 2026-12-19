export const discoveries = [
  { selector: '.obstacle-rock', label: 'Explore the rock', sound: 'rock', line: 'That rock looks heavy!', scenes: ['dark', 'blocked'] },
  { selector: '.crab-npc', label: 'Say hello to Crab', sound: 'bubble-pop', line: 'Hello, Crab! What have you found?', scenes: ['chapter2-arrival', 'chapter2-anchor', 'chapter2-light-choice'] },
  { selector: '.offered-anchor', label: 'Explore the anchor', sound: 'rock', line: 'An anchor! It must be very heavy.', scenes: ['chapter2-anchor'] },
  { selector: '.crab-light', label: 'Look at the light', sound: 'light', line: 'What a warm little light!', scenes: ['chapter2-light-choice'] },
  { selector: '.compass-shell-object', label: 'Explore the giant shell', sound: 'light', line: 'This giant shell has a song of its own!', scenes: ['chapter3-shell', 'chapter3-shell-open', 'chapter3-compass-held'] },
  { selector: '.compass-object', label: 'Explore the compass', sound: 'light', line: 'Look at the needle! Which way will it point?', scenes: ['chapter3-shell-open', 'chapter3-compass-held'] },
]

// Hit targets live with the artwork, so camera motion never leaves them behind.
export const attachObjectDiscovery = (game, { canInspect, inspect }) => {
  const doc = game.ownerDocument
  const buttons = discoveries.map(item => {
    const prop = game.querySelector(item.selector)
    const button = doc.createElement('button')
    button.type = 'button'
    button.className = 'object-discovery'
    button.setAttribute('aria-label', item.label)
    button.hidden = true
    prop.append(button)
    button.addEventListener('click', () => {
      if (button.hidden || game.dataset.phase !== 'play' || !item.scenes.includes(game.dataset.scene) || !canInspect()) return
      inspect(item, button)
    })
    return { item, button }
  })
  const sync = () => buttons.forEach(({ item, button }) => {
    button.hidden = game.dataset.phase !== 'play' || !item.scenes.includes(game.dataset.scene)
  })
  const observer = new doc.defaultView.MutationObserver(sync)
  observer.observe(game, { attributes: true, attributeFilter: ['data-phase', 'data-scene'] })
  sync()
  return () => { observer.disconnect(); buttons.forEach(({ button }) => button.remove()) }
}
