// Display-only deformation: the scene position and hit-box never move.
export const createJellySpring = () => {
  const axes = { x: { value: 0, velocity: 0 }, y: { value: 0, velocity: 0 } }
  let target = { x: 0, y: 0 }, held = false
  return {
    pull(x, y) { held = true; target = { x: Math.tanh(x / 150), y: Math.tanh(y / 150) } },
    release() { held = false; target = { x: 0, y: 0 } },
    reset() { held = false; target = { x: 0, y: 0 }; for (const axis of Object.values(axes)) { axis.value = 0; axis.velocity = 0 } },
    sample(seconds, reduced = false) {
      if (reduced) this.reset()
      const duration = Math.min(0.064, Math.max(0, seconds))
      const steps = Math.max(1, Math.ceil(duration / 0.008))
      const dt = duration / steps
      for (let index = 0; index < steps; index++) for (const [name, axis] of Object.entries(axes)) {
        const stiffness = held ? 520 : 190
        const damping = held ? 42 : 17
        axis.velocity += ((target[name] - axis.value) * stiffness - axis.velocity * damping) * dt
        axis.value += axis.velocity * dt
        if (Math.abs(axis.value - target[name]) < 0.0001 && Math.abs(axis.velocity) < 0.001) {
          axis.value = target[name]; axis.velocity = 0
        }
      }
      const { x, y } = { x: axes.x.value, y: axes.y.value }
      return { x, y, active: held || Object.values(axes).some(axis => axis.value || axis.velocity) }
    },
  }
}

export const deformJellyPoint = (point, grip, motion) => {
  const t = Math.max(0, 1 - Math.hypot(point.x - grip.x, point.y - grip.y) / grip.radius)
  if (!t) return point
  const weight = t * t * (3 - 2 * t)
  // Bound the spatial gradient: a long pull stretches instead of folding the outline.
  const amount = grip.radius * 0.55 / Math.max(1, Math.hypot(motion.x, motion.y))
  return { ...point, x: point.x + motion.x * amount * weight, y: point.y + motion.y * amount * weight }
}

export const createJellyDeformation = () => {
  let fields = [], held = null
  return {
    grab(point, radius) {
      held?.spring.release()
      held = { grip: { ...point, radius }, spring: createJellySpring(), motion: { x: 0, y: 0, active: true } }
      fields.push(held)
    },
    pull(x, y) { held?.spring.pull(x, y) },
    release() { held?.spring.release(); held = null },
    reset() { fields = []; held = null },
    sample(seconds, reduced) {
      if (reduced) this.reset()
      for (const field of fields) field.motion = field.spring.sample(seconds)
      fields = fields.filter(field => field === held || field.motion.active)
      return fields.length > 0
    },
    // Released fields finish recoiling when another point is grabbed. No origin jump.
    deform(point) { return fields.reduce((current, field) => deformJellyPoint(current, field.grip, field.motion), point) },
  }
}

export const attachJellyDrag = (game, host, canInteract) => {
  const doc = host.ownerDocument
  const win = doc.defaultView
  const deformation = createJellyDeformation()
  const svg = host.querySelector('svg')
  let pointer = null, suppressed = false, lastTime = 0
  const end = () => {
    const previous = pointer
    pointer = null
    if (previous && host.hasPointerCapture(previous.id)) host.releasePointerCapture(previous.id)
    deformation.release()
  }
  const cancel = () => { suppressed ||= Boolean(pointer?.dragged); end(); deformation.reset(); delete game.dataset.jelly }
  const localPoint = (event, inverse) => {
    const point = svg.createSVGPoint()
    point.x = event.clientX
    point.y = event.clientY
    return point.matrixTransform(inverse)
  }
  host.addEventListener('pointerdown', event => {
    if (pointer || !event.isPrimary || event.button !== 0) return
    // Any new activation ends suppression belonging to an earlier cancelled drag.
    suppressed = false
    if (!event.target.closest('path') || !canInteract()) return
    const matrix = svg.getScreenCTM()
    if (!matrix) return
    const inverse = matrix.inverse()
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, start: localPoint(event, inverse), inverse, dragged: false }
    host.setPointerCapture(event.pointerId)
  })
  host.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return
    const x = event.clientX - pointer.x, y = event.clientY - pointer.y
    if (!pointer.dragged && Math.hypot(x, y) < 8) return
    const current = localPoint(event, pointer.inverse)
    if (!pointer.dragged) {
      const bounds = svg.querySelector('g').getBBox()
      const radius = Math.max(120, Math.min(230, Math.max(bounds.width, bounds.height) * 0.65))
      deformation.grab({ x: pointer.start.x, y: pointer.start.y }, radius)
      pointer.dragged = true
    }
    suppressed = true
    game.dataset.jelly = 'held'
    deformation.pull(current.x - pointer.start.x, current.y - pointer.start.y)
    event.preventDefault()
  })
  host.addEventListener('pointerup', event => { if (pointer?.id === event.pointerId) end() })
  host.addEventListener('pointercancel', event => { if (pointer?.id === event.pointerId) cancel() })
  host.addEventListener('lostpointercapture', event => { if (pointer?.id === event.pointerId) end() })
  host.addEventListener('dragstart', event => event.preventDefault())
  win.addEventListener('blur', cancel)
  win.addEventListener('resize', cancel)
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) cancel() })
  doc.addEventListener('keydown', event => { if (event.key === 'Escape') cancel() })
  return {
    cancel,
    deform: point => deformation.deform(point),
    consumeClick(event) {
      if (event.detail === 0) return false
      const result = suppressed
      suppressed = false
      return result
    },
    apply(pose, timestamp, reduced) {
      if (!canInteract()) cancel()
      const active = deformation.sample(lastTime ? (timestamp - lastTime) / 1000 : 1 / 60, reduced)
      lastTime = timestamp
      if (active) {
        game.dataset.jelly = pointer?.dragged ? 'held' : 'settling'
      } else delete game.dataset.jelly
      return pose
    },
  }
}
