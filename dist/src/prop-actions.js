export const propActionBeats = {
  'open-echo-gate': [
    ['chapter2-gate-rumble', 'surprised', 'gate-rumble', 650],
    ['chapter2-gate-opening', 'surprised', null, 2300],
    ['chapter2-gate-open', 'celebrate', null, 800],
  ],
  'get-compass': [
    ['chapter3-compass-approach', 'curious', 'swim', 1800],
    ['chapter3-compass-lift', 'thinking', 'light', 800],
    ['chapter3-compass-return', 'proud', 'swim', 1800],
    ['chapter3-compass-held', 'proud', null, 650],
  ],
}

export const playPropAction = async (id, { isCurrent, scene, pose, sound, wait }) => {
  for (const [name, expression, effect, duration] of propActionBeats[id]) {
    if (!isCurrent()) return false
    scene(name)
    pose(expression)
    if (effect) sound(effect)
    await wait(duration)
  }
  return isCurrent()
}

// Use the animated actor's actual bounds, not a second independently timed path.
export const attachCarriedProps = (game, actor) => {
  const win = game.ownerDocument.defaultView
  const world = game.querySelector('.world')
  const compass = game.querySelector('.compass-object')
  let frame = 0
  const update = () => {
    frame = 0
    const scene = game.dataset.scene
    const held = ['chapter3-compass-lift', 'chapter3-compass-return', 'chapter3-compass-held', 'chapter3-route-revealed'].includes(scene)
    compass.toggleAttribute('data-carried', held)
    if (!held) return
    const a = actor.getBoundingClientRect(), w = world.getBoundingClientRect()
    compass.style.setProperty('--carry-x', `${(a.left + a.width * .86 - w.left) * world.clientWidth / w.width}px`)
    compass.style.setProperty('--carry-y', `${(a.top + a.height * .65 - w.top) * world.clientHeight / w.height}px`)
    if (!game.ownerDocument.hidden) frame = win.requestAnimationFrame(update)
  }
  const sync = () => { win.cancelAnimationFrame(frame); update() }
  new win.MutationObserver(sync).observe(game, { attributes: true, attributeFilter: ['data-scene'] })
  game.ownerDocument.addEventListener('visibilitychange', sync)
  sync()
}
