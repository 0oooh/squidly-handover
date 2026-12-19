const excluded = 'button, a, input, select, textarea, [role="button"], .hud-header, .message-hud, .dialogue, #message-hud, #dialogue, #mascot, .object-discovery, .game-menu, .journey-map'
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

// Stay on the near side of the authored obstacles: free swimming never solves
// a message or enters the next scene. Coordinates are local to the game frame.
export const swimDestination = (x, y, width, height, floor, chapter) => ({
  x: clamp(x, width * .12, width * (chapter === 1 ? .55 : .60)),
  y: clamp(y, height * .24, Math.max(height * .24, Math.min(height * .65, floor - height * .16))),
})

export const attachClickSwim = (game, motion, { canSwim, reducedMotion = false }) => {
  const doc = game.ownerDocument
  const marker = doc.createElement('span')
  marker.className = 'swim-destination'
  marker.setAttribute('aria-hidden', 'true')
  game.append(marker)
  let down = null, ripple = null
  const allowed = target => game.dataset.phase === 'play' && canSwim() && !target.closest(excluded)
  game.addEventListener('pointerdown', event => {
    down = event.button === 0 && allowed(event.target) ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null
  })
  game.addEventListener('pointercancel', () => { down = null })
  game.addEventListener('pointerup', event => {
    const start = down
    down = null
    if (!start || start.id !== event.pointerId || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8 || !allowed(event.target)) return
    const rect = game.getBoundingClientRect()
    const dock = doc.querySelector('#message-hud').getBoundingClientRect()
    const point = swimDestination(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height, dock.top - rect.top, Number(game.dataset.chapter))
    motion.swim(point.x, point.y)
    marker.style.left = `${point.x}px`
    marker.style.top = `${point.y}px`
    ripple?.cancel()
    ripple = marker.animate([
      { opacity: .65, transform: 'translate(-50%, -50%) scale(.4)' },
      { opacity: 0, transform: `translate(-50%, -50%) scale(${reducedMotion ? .4 : 1.4})` },
    ], { duration: reducedMotion ? 180 : 750 })
  })
  const observer = new doc.defaultView.MutationObserver(() => {
    if (game.dataset.phase !== 'play' || !canSwim()) {
      down = null
      motion.stop()
      ripple?.cancel()
    }
  })
  observer.observe(game, { attributes: true, attributeFilter: ['data-phase'] })
}
