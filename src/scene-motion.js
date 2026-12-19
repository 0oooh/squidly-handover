const placement = (win, element) => {
  const css = win.getComputedStyle(element)
  return Object.fromEntries(['left', 'top', 'transform', 'opacity'].map(key => [key, css[key]]))
}

// The displayed frame is the starting point of the next swim, including when
// Continue/Skip interrupts an entrance. CSS owns destinations and camera shots.
export const createSceneMotion = (game, element, reducedMotion = false) => {
  const win = game.ownerDocument.defaultView
  let travel = null
  let swimming = false
  const move = (scene, restart = false) => {
    if (game.dataset.scene === scene && !restart) return false
    const from = placement(win, element)
    travel?.cancel()
    travel = null
    if (swimming) {
      element.style.removeProperty('left')
      element.style.removeProperty('top')
      swimming = false
    }
    game.dataset.scene = scene
    if (game.dataset.phase === 'cinematic' || reducedMotion) return true
    const to = placement(win, element)
    const keyframes = scene === 'opening'
      ? [{ ...to, left: '-14%', transform: 'translate(-50%, -50%) rotate(-20deg) scale(.8)' }, to]
      : [from, to]
    travel = element.animate(keyframes, {
      duration: scene === 'opening' ? 2400 : 1500,
      easing: 'cubic-bezier(.2, .8, .3, 1)',
    })
    return true
  }
  move.swim = (x, y) => {
    const from = placement(win, element)
    travel?.cancel()
    swimming = true
    element.style.left = `${x}px`
    element.style.top = `${y}px`
    const to = placement(win, element)
    const distance = Math.hypot(x - parseFloat(from.left), y - parseFloat(from.top))
    travel = reducedMotion ? null : element.animate([from, to], {
      duration: Math.min(1900, Math.max(550, distance * 3)),
      easing: 'cubic-bezier(.3, 0, .2, 1)',
    })
  }
  move.stop = () => {
    if (!swimming) return
    const current = placement(win, element)
    travel?.cancel()
    travel = null
    element.style.left = current.left
    element.style.top = current.top
  }
  return move
}
