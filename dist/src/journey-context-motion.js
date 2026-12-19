import { stepSpring } from './spring.js'

// Keep the glass at its top-left anchor; only its bounds change, never text scale.
export const createContextMotion = (panel, media) => {
  const win = panel.ownerDocument.defaultView
  const content = panel.firstElementChild
  const width = { value: 0, velocity: 0 }, height = { value: 0, velocity: 0 }
  let target, frame = 0, previous = 0, ghost = null, animations = []
  const measure = element => {
    const style = win.getComputedStyle(element)
    return { width: parseFloat(style.width) || element.offsetWidth, height: parseFloat(style.height) || element.offsetHeight }
  }
  const clearText = () => {
    animations.forEach(animation => animation.cancel())
    animations = []
    ghost?.remove(); ghost = null
  }
  const releaseBounds = () => {
    panel.style.width = ''; panel.style.height = ''; content.style.width = ''
  }
  const reset = () => {
    win.cancelAnimationFrame(frame)
    frame = previous = 0
    width.velocity = height.velocity = 0
    clearText(); releaseBounds()
  }
  const paint = time => {
    const dt = previous ? (time - previous) / 1000 : 1 / 60
    previous = time
    stepSpring(width, target.width, dt, 24)
    stepSpring(height, target.height, dt, 24)
    panel.style.width = `${width.value}px`
    panel.style.height = `${height.value}px`
    if (width.value !== target.width || height.value !== target.height) frame = win.requestAnimationFrame(paint)
    else { frame = previous = 0; releaseBounds() }
  }
  media.addEventListener('change', reset)
  win.addEventListener('resize', reset)
  return {
    reset,
    update(change, animate = true) {
      if (!animate || media.matches || !panel.offsetWidth) { reset(); change(); return }
      const before = measure(panel)
      const computed = win.getComputedStyle(content)
      const shown = { opacity: computed.opacity, transform: computed.transform }
      const old = content.cloneNode(true)
      old.style.width = `${measure(content).width}px`
      old.style.opacity = shown.opacity
      old.style.transform = shown.transform
      old.style.color = win.getComputedStyle(panel).getPropertyValue('--unit-light')
      old.classList.add('journey-context-ghost')
      old.setAttribute('aria-hidden', 'true'); old.inert = true
      clearText(); releaseBounds()
      change()
      target = measure(panel)
      // Lay out new text once at its destination width, so wrapping never jitters.
      content.style.width = `${measure(content).width}px`
      if (!frame) { width.value = before.width; height.value = before.height }
      panel.style.width = `${width.value}px`; panel.style.height = `${height.value}px`
      ghost = old; panel.append(old)
      const outgoing = old.animate([
        { opacity: shown.opacity, transform: shown.transform },
        { opacity: 0, transform: 'translateY(-4px)' },
      ], { duration: 130, easing: 'ease-out', fill: 'forwards' })
      outgoing.onfinish = () => { old.remove(); if (ghost === old) ghost = null }
      animations = [outgoing, content.animate([
        { opacity: 0, transform: 'translateY(5px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: 260, easing: 'cubic-bezier(.2,.8,.25,1)' })]
      if (!frame) frame = win.requestAnimationFrame(paint)
    },
  }
}
