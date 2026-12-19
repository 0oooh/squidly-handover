// A small fixed pool, not a particle emitter. Each visible bubble has its own
// hit area; scenery/UI above this layer always wins pointer hit testing.
export const bubblePlacements = [
  { x: 10, size: 28, duration: 18, delay: -3 },
  { x: 16, size: 38, duration: 23, delay: -13 },
  { x: 37, size: 23, duration: 20, delay: -8 },
  { x: 66, size: 32, duration: 21, delay: -16 },
  { x: 79, size: 24, duration: 19, delay: -6 },
  { x: 91, size: 36, duration: 24, delay: -19 },
]

export const attachSeaBubbles = (container, audio) => {
  const doc = container.ownerDocument, win = doc.defaultView
  const timers = new Map()
  const buttons = bubblePlacements.map((bubble, index) => {
    const button = doc.createElement('button')
    button.type = 'button'
    button.className = 'sea-bubble'
    button.setAttribute('aria-label', `Pop bubble ${index + 1}`)
    button.style.cssText = `--bubble-x:${bubble.x}%;--bubble-size:${bubble.size}px;--rise-time:${bubble.duration}s;--rise-delay:${bubble.delay}s;--rest-y:${18 + index * 9}%;`
    button.innerHTML = '<span class="bubble-ring"></span><span class="bubble-spray"></span>'
    button.addEventListener('focus', () => {
      if (!button.matches(':focus-visible')) return
      // Keyboard users can stop a target. Pointer approach never changes its
      // trajectory or pauses it. Only bring an off-screen keyboard target in.
      const bounds = button.getBoundingClientRect(), area = container.getBoundingClientRect()
      if (bounds.bottom < area.top + 12 || bounds.top > area.bottom - 60) {
        const animation = button.getAnimations().find(item => item.animationName === 'sea-bubble-rise')
        if (animation) animation.currentTime = ((bubble.duration * .5 + bubble.delay + bubble.duration) % bubble.duration) * 1000
      }
      button.dataset.keyboardFocus = 'true'
    })
    button.addEventListener('blur', () => { delete button.dataset.keyboardFocus })
    button.addEventListener('click', () => {
      if (button.dataset.popped || doc.hidden) return
      button.dataset.popped = 'true'
      button.setAttribute('aria-disabled', 'true')
      audio.play('bubble-pop')
      timers.set(button, win.setTimeout(() => {
        timers.delete(button)
        restore(button)
      }, 1100))
    })
    container.append(button)
    return button
  })
  const restore = button => {
    delete button.dataset.popped
    button.removeAttribute('aria-disabled')
  }
  const reset = () => {
    for (const timer of timers.values()) win.clearTimeout(timer)
    timers.clear()
    buttons.forEach(restore)
  }
  const visibility = () => { container.classList.toggle('is-paused', doc.hidden); if (doc.hidden) reset() }
  doc.addEventListener('visibilitychange', visibility)
  visibility()
  return { reset }
}
