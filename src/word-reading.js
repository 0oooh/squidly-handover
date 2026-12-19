import { stepSpring } from './spring.js'
import { spokenWord } from './speech.js'
import { bounceWord } from './word-pulse.js'

export const wordShift = (word, active) => {
  if (!active || word === active || Math.abs(word.offsetTop - active.offsetTop) > 4) return 0
  return Math.sign(word.offsetLeft - active.offsetLeft) * active.offsetWidth * 0.05
}

export const attachWordReading = (containers, speech, audio) => {
  const doc = containers[0].ownerDocument
  const win = doc.defaultView
  const reduce = win.matchMedia('(prefers-reduced-motion: reduce)')
  const springs = new Map()
  let frame = 0, lastTime = 0, hovered = null, focused = null, pressed = false
  const axis = () => ({ value: 0, velocity: 0, target: 0 })
  const animate = time => {
    const dt = lastTime ? (time - lastTime) / 1000 : 1 / 60
    lastTime = time
    for (const [button, spring] of springs) {
      if (!button.isConnected) { springs.delete(button); continue }
      for (const value of [spring.hover, spring.shift]) {
        if (reduce.matches) { value.value = 0; value.velocity = 0 }
        else if (!pressed) stepSpring(value, value.target, dt)
      }
      button.style.setProperty('--word-hover', spring.hover.value)
      button.style.setProperty('--word-shift', `${spring.shift.value}px`)
    }
    const moving = !pressed && !reduce.matches && [...springs.values()].some(s =>
      [s.hover, s.shift].some(v => v.velocity || v.value !== v.target))
    frame = moving ? win.requestAnimationFrame(animate) : 0
    if (!moving) lastTime = 0
  }
  const schedule = () => {
    if (!frame) frame = win.requestAnimationFrame(animate)
  }
  const retarget = () => {
    const active = hovered?.isConnected && !hovered.disabled ? hovered :
      focused?.isConnected && !focused.disabled ? focused : null
    containers.forEach(container => container.querySelectorAll('.read-word').forEach(button => {
      if (!springs.has(button)) springs.set(button, { hover: axis(), shift: axis() })
      const spring = springs.get(button)
      spring.hover.target = button === active ? 1 : 0
      spring.shift.target = container.contains(active) ? wordShift(button, active) : 0
    }))
    schedule()
  }
  const reset = () => { hovered = focused = null; pressed = false; retarget() }
  const sync = () => {
    containers.forEach(container => container.querySelectorAll('.read-word').forEach(button => {
    button.disabled = !audio.settings.speech || !speech.supported
    }))
    retarget()
  }
  containers.forEach(container => {
    container.addEventListener('click', event => {
      const button = event.target.closest('.read-word')
      if (button && !button.disabled) speech.speak(button.dataset.word, button, { onStart: () => bounceWord(button, reduce.matches) })
    })
    container.addEventListener('pointerover', event => {
      const button = event.target.closest('.read-word')
      if (button && !button.disabled && event.pointerType !== 'touch') { hovered = button; retarget() }
    })
    container.addEventListener('pointerout', event => {
      const button = event.target.closest('.read-word')
      if (button && !button.contains(event.relatedTarget)) {
        if (hovered === button) hovered = null
        // A mouse click leaves focus behind, but must not leave hover behind.
        if (focused === button && !button.matches(':focus-visible')) focused = null
        retarget()
      }
    })
    container.addEventListener('focusin', event => {
      if (event.target.matches('.read-word:focus-visible')) { focused = event.target; retarget() }
    })
    container.addEventListener('focusout', event => { if (focused === event.target) { focused = null; retarget() } })
    // Hold hit targets still between down/up, including while neighbours are moving.
    container.addEventListener('pointerdown', event => {
      if (event.target.closest('.read-word')) { focused = null; pressed = true }
    })
  })
  win.addEventListener('pointerup', () => { pressed = false; retarget() })
  win.addEventListener('pointercancel', reset)
  win.addEventListener('blur', reset)
  win.addEventListener('resize', reset)
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) reset() })
  audio.subscribe(sync)
  reduce.addEventListener('change', schedule)
  return (container, text) => {
    // Selecting a card re-renders the HUD; preserve the word hit targets/focus.
    if (container.dataset.readText === text) return
    speech.cancel()
    container.dataset.readText = text
    const fragment = doc.createDocumentFragment()
    for (const part of text.split(/(\s+)/)) {
      if (!part) continue
      if (/^\s+$/.test(part) || !spokenWord(part)) { fragment.append(doc.createTextNode(part)); continue }
      const button = doc.createElement('button')
      button.type = 'button'
      button.className = 'read-word'
      button.dataset.word = spokenWord(part)
      button.setAttribute('aria-label', spokenWord(part))
      button.title = `Read “${spokenWord(part)}” aloud`
      button.textContent = part
      fragment.append(button)
    }
    container.replaceChildren(fragment)
    for (const button of springs.keys()) if (!button.isConnected) springs.delete(button)
    sync()
  }
}
