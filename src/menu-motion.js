import { stepSpring } from './spring.js'

export const createMenuMotion = (panel, guide, content, reducedMotion) => {
  const win = panel.ownerDocument.defaultView
  const menu = { value: 0, velocity: 0, open: false }
  const detail = { value: 0, velocity: 0, open: false }
  let guideHeight = 0
  let frame = 0
  let lastFrame = 0

  const measure = () => {
    // Layout height, not transformed screen height while the parent is scaling in.
    if (!panel.hidden && !guide.hidden) guideHeight = content.offsetHeight
  }
  const update = timestamp => {
    const dt = lastFrame ? (timestamp - lastFrame) / 1000 : 1 / 60
    lastFrame = timestamp
    for (const spring of [menu, detail]) {
      if (reducedMotion.matches) { spring.value = Number(spring.open); spring.velocity = 0 }
      else stepSpring(spring, Number(spring.open), dt)
    }
    panel.style.opacity = menu.value
    panel.style.transform = `translateY(${-8 * (1 - menu.value)}px) scale(${0.96 + 0.04 * menu.value})`
    guide.style.height = `${guideHeight * detail.value}px`
    guide.style.opacity = detail.value
    panel.hidden = !menu.open && menu.value === 0
    guide.hidden = !detail.open && detail.value === 0
    const moving = [menu, detail].some(spring => spring.velocity !== 0 || spring.value !== Number(spring.open))
    frame = moving ? win.requestAnimationFrame(update) : 0
    if (!moving) lastFrame = 0
  }
  const schedule = () => {
    if (reducedMotion.matches) {
      win.cancelAnimationFrame(frame)
      frame = 0
      update(0)
    } else if (!frame) frame = win.requestAnimationFrame(update)
  }
  win.addEventListener('resize', () => { measure(); schedule() })
  reducedMotion.addEventListener('change', schedule)
  panel.ownerDocument.fonts?.ready.then(() => { measure(); schedule() })

  return {
    refresh() { measure(); schedule() },
    get menuOpen() { return menu.open },
    get guideOpen() { return detail.open },
    setMenuOpen(open) {
      menu.open = open
      panel.inert = !open
      panel.setAttribute('aria-hidden', String(!open))
      if (open) {
        panel.hidden = false
        if (detail.open) guide.hidden = false
        measure()
      }
      schedule()
    },
    setGuideOpen(open) {
      detail.open = open
      guide.inert = !open
      guide.setAttribute('aria-hidden', String(!open))
      if (open) { guide.hidden = false; measure() }
      schedule()
    },
  }
}
