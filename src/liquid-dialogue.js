import { stepSpring } from './spring.js'
import { sideReach } from './dialogue-anchor.js'

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const rubber = value => 38 * Math.tanh(value / 85)
const smooth = value => { const t = clamp(value, 0, 1); return t * t * (3 - 2 * t) }

// Ink travels first, then blooms around the leading edge. The final outline is
// unchanged: only the entrance passes through this curved, narrow plume.
export const inkRevealPoint = (point, width, height, side, progress, tailY = height * .55) => {
  if (side.endsWith('-up')) {
    const flipped = inkRevealPoint({ x: point.x, y: height - point.y }, width, height, side.slice(0, -3), progress)
    return { x: flipped.x, y: height - flipped.y }
  }
  const p = clamp(progress, 0, 1)
  if (p === 1) return point
  const lateral = side.startsWith('side-')
  const sourceX = lateral ? (side === 'side-left' ? -sideReach(width) : width + sideReach(width))
    : width * (side === 'center' ? .445 : side === 'right' ? .985 : .015)
  const sourceY = lateral ? tailY : height * 1.14
  const reach = 1 - (1 - p) ** 1.55
  const bloom = smooth((p - .35) / .65)
  const along = clamp(Math.abs(point.x - sourceX) / (width * (side === 'center' ? .55 : .985)), 0, 1)
  const headBloom = bloom + .15 * Math.sin(Math.PI * bloom) * smooth((along - .25) / .75)
  const centreY = sourceY + (height * .48 - sourceY) * reach
    + (sourceY - height * .48) * (1 - smooth(along / .5)) * (1 - bloom) * reach
  const tip = lateral ? smooth(Math.max(-point.x, point.x - width) / sideReach(width)) : smooth((point.y / height - 1) / .14)
  const x = sourceX + (point.x - sourceX) * (.004 + .996 * reach)
  const y = centreY + (point.y - height * .48) * (.02 + .98 * headBloom)
  return {
    x: x + (point.x - x) * tip,
    y: y + (point.y - y) * tip,
  }
}

export const inkTextReveal = progress => smooth((progress - .9) / .095)

// An authored pebble outline, including its curved tail. No filters or WebGL.
export const pebblePoints = (width, height, side = 'left', tailY = height * .55) => {
  if (side.endsWith('-up')) return pebblePoints(width, height, side.slice(0, -3)).map(p => ({ x: p.x, y: height - p.y }))
  const lateral = side.startsWith('side-')
  const tip = -sideReach(width) / width, yTip = tailY / height, radius = Math.min(.13, 27 / height)
  const curves = lateral ? [
    [[.09, .06], [.23, -.02], [.55, .02], [.76, .034]],
    [[.76, .034], [.93, .044], [.99, .09], [.99, .39]],
    [[.99, .39], [1.01, .69], [.99, .93], [.88, .95]],
    [[.88, .95], [.64, .995], [.33, .95], [.14, .96]],
    [[.14, .96], [.035, .96], [.012, Math.max(.91, yTip + radius)], [.012, yTip + radius]],
    [[.012, yTip + radius], [.012, yTip + radius * .34], [tip * .72, yTip + radius * .22], [tip, yTip]],
    [[tip, yTip], [tip * .55, yTip - radius * .14], [.012, yTip - radius * .18], [.012, yTip - radius]],
    [[.012, yTip - radius], [.012, Math.min(.14, yTip - radius)], [.016, .07], [.09, .06]],
  ] : [
    [[.08, .12], [.22, -.04], [.47, -.03], [.65, .09]],
    [[.65, .09], [.84, .22], [.93, .09], [.98, .38]],
    [[.98, .38], [1.04, .65], [.99, .94], [.91, .97]],
    ...(side === 'none' ? [
      [[.91, .97], [.68, 1], [.36, .84], [.08, .91]],
      [[.08, .91], [-.025, .86], [-.025, .31], [.08, .12]],
    ] : side === 'center' ? [
      [[.91, .97], [.79, 1.01], [.72, .92], [.61, .94]],
      [[.61, .94], [.55, .95], [.515, 1.13], [.445, 1.14]],
      [[.445, 1.14], [.5, 1.04], [.49, .95], [.44, .95]],
      [[.44, .95], [.29, .95], [.07, 1], [.035, .86]],
      [[.035, .86], [-.015, .68], [-.025, .26], [.08, .12]],
    ] : [
      [[.91, .97], [.79, 1.05], [.67, .84], [.51, .86]],
      [[.51, .86], [.31, .85], [.24, .82], [.16, .98]],
      [[.16, .98], [.12, 1.06], [.07, 1.15], [.015, 1.14]],
      [[.015, 1.14], [.06, 1.06], [.09, .94], [.075, .82]],
      [[.075, .82], [-.025, .7], [-.025, .31], [.08, .12]],
    ]),
  ]
  // Long lines grow the middle of the bubble. Keep the curves above and
  // below the controls as shallow as on a short bubble, preserving the tip.
  const extra = lateral ? 0 : Math.max(0, height - 160)
  const mirror = side === 'right' || side === 'side-right'
  return curves.flatMap(curve => Array.from({ length: 7 }, (_, index) => {
    const t = index / 7
    const u = 1 - t
    const axis = n => u ** 3 * curve[0][n] + 3 * u ** 2 * t * curve[1][n] + 3 * u * t ** 2 * curve[2][n] + t ** 3 * curve[3][n]
    const y = axis(1)
    const stretch = y <= 0 || y >= 1 ? y : smooth((y - .22) / .56)
    return { x: (mirror ? 1 - axis(0) : axis(0)) * width, y: y * (height - extra) + stretch * extra }
  }))
}

export const smoothOutline = points => {
  const at = index => points[(index + points.length) % points.length]
  const xy = point => `${point.x.toFixed(2)} ${point.y.toFixed(2)}`
  return `M${xy(points[0])}` + points.map((point, index) => {
    const previous = at(index - 1), next = at(index + 1), after = at(index + 2)
    return `C${xy({ x: point.x + (next.x - previous.x) / 6, y: point.y + (next.y - previous.y) / 6 })} ${xy({ x: next.x - (after.x - point.x) / 6, y: next.y - (after.y - point.y) / 6 })} ${xy(next)}`
  }).join('') + 'Z'
}

export const createLiquidSurface = () => {
  const opening = { value: 0, velocity: 0 }
  const dragX = { value: 0, velocity: 0 }, dragY = { value: 0, velocity: 0 }
  const contactX = { value: 0, velocity: 0 }, contactY = { value: 0, velocity: 0 }
  const waves = Array.from({ length: 56 }, () => ({ value: 0, velocity: 0 }))
  let points = [], width = 1, height = 1, side = 'left', tailY
  let grip = null, held = false, targetX = 0, targetY = 0
  const reset = () => {
    grip = null; held = false; targetX = targetY = 0
    for (const spring of [dragX, dragY, contactX, contactY, ...waves]) { spring.value = 0; spring.velocity = 0 }
  }
  const impulse = (x, y, strength) => {
    let closest = 0
    points.forEach((p, i) => {
      if (Math.hypot(p.x - x, p.y - y) < Math.hypot(points[closest].x - x, points[closest].y - y)) closest = i
    })
    waves.forEach((wave, i) => {
      const distance = Math.min(Math.abs(i - closest), waves.length - Math.abs(i - closest))
      wave.velocity = clamp(wave.velocity + strength * Math.exp(-(distance ** 2) / 12), -220, 220)
    })
  }
  return {
    resize(w, h, tail, tipY) {
      width = Math.max(w, 1); height = Math.max(h, 1); side = tail; tailY = tipY
      points = pebblePoints(width, height, side, tailY)
    },
    open(fresh, reduce = false) {
      if (fresh) {
        reset(); opening.value = reduce ? 1 : 0; opening.velocity = 0
        if (!reduce) impulse(width * .75, height * .1, 115)
      }
      else if (!reduce) impulse(width * .7, height, 50)
      if (reduce) { reset(); opening.value = 1; opening.velocity = 0 }
    },
    press(x, y) {
      if (!grip || (dragX.value === 0 && dragY.value === 0)) {
        contactX.value = x; contactY.value = y
        contactX.velocity = contactY.velocity = 0
      }
      grip = { x, y }; held = true; targetX = targetY = 0; impulse(x, y, -190)
    },
    drag(x, y) { if (held) { targetX = rubber(x - grip.x); targetY = rubber(y - grip.y) } },
    release() {
      if (!held) return
      held = false
      // Keep spring position/velocity through recoil; the displaced liquid sends a wave along the rim.
      if (grip) impulse(grip.x, grip.y, Math.min(150, Math.hypot(dragX.value, dragY.value) * 4))
      targetX = targetY = 0
    },
    stop() { reset(); opening.value = 1; opening.velocity = 0 },
    step(seconds) {
      const dt = clamp(seconds, 0, .05)
      stepSpring(opening, 1, dt * .58)
      stepSpring(dragX, targetX, dt); stepSpring(dragY, targetY, dt)
      if (grip) { stepSpring(contactX, grip.x, dt); stepSpring(contactY, grip.y, dt) }
      // Neighbour coupling carries the dent around the rim, rather than scaling the whole bubble.
      const count = Math.max(1, Math.ceil(dt / .008))
      const h = dt / count
      for (let step = 0; step < count; step++) {
        const values = waves.map(wave => wave.value)
        waves.forEach((wave, i) => {
          const neighbours = values[(i + 55) % 56] + values[(i + 1) % 56] - 2 * values[i]
          wave.velocity += (-145 * wave.value + 390 * neighbours - 10 * wave.velocity) * h
          wave.value = clamp(wave.value + wave.velocity * h, -20, 20)
        })
      }
      for (const wave of waves) {
        if (Math.abs(wave.value) < .005 && Math.abs(wave.velocity) < .02) { wave.value = 0; wave.velocity = 0 }
      }
      return [opening, dragX, dragY, contactX, contactY, ...waves].some(spring => spring.velocity !== 0) || opening.value !== 1
    },
    get reveal() { return opening.value },
    outline(ambientTime = null) {
      const fade = ambientTime === null ? 0 : clamp(ambientTime / .7, 0, 1)
      const idleAmount = fade * fade * (3 - 2 * fade) * Math.min(1, width / 330, height / 160) * opening.value
      return points.map((point, i) => {
        const normalX = (point.x - width / 2) / width, normalY = (point.y - height / 2) / height
        const normalLength = Math.hypot(normalX, normalY) || 1
        const local = grip ? Math.exp(-((point.x - contactX.value) ** 2 + (point.y - contactY.value) ** 2) / (2 * 100 ** 2)) : 0
        // Two broad travelling swells, not a whole-bubble scale or a repeating shake.
        // Keep the tapered tail quieter so it stays attached to the speaker.
        const angle = Math.atan2(normalY, normalX)
        const tailQuiet = side.startsWith('side-')
          ? 1 - clamp(Math.max(-point.x, point.x - width) / sideReach(width), 0, 1)
          : 1 - .85 * clamp((point.y / height - .85) / .22, 0, 1)
        const idle = idleAmount * tailQuiet * (4.8 * Math.sin(2 * angle + ambientTime * 1.1)
          + 2.4 * Math.sin(3 * angle - ambientTime * .78 + .6))
        const wave = waves[i].value * opening.value + idle
        const ink = inkRevealPoint(point, width, height, side, opening.value, tailY)
        return {
          x: ink.x + normalX / normalLength * wave + dragX.value * local,
          y: ink.y + normalY / normalLength * wave + dragY.value * local,
        }
      })
    },
  }
}

// One attachment for the game's page lifetime. The outer dialogue uses layout pixels,
// never a CSS scale; only this decorative surface deforms, not text or button hit areas.
export const attachLiquidDialogue = element => {
  const win = element.ownerDocument.defaultView
  const doc = element.ownerDocument
  const reduce = win.matchMedia('(prefers-reduced-motion: reduce)')
  const svg = element.querySelector('.dialogue-surface')
  const path = svg.querySelector('path')
  const surface = createLiquidSurface()
  let frame = 0, lastFrame = 0, visible = false, kind = '', pointer = null, ambientTime = 0
  const canAnimate = () => visible && !doc.hidden && !reduce.matches && kind !== 'narrator'
  const paint = () => {
    path.setAttribute('d', smoothOutline(surface.outline(reduce.matches || kind === 'narrator' ? null : ambientTime)))
    element.style.setProperty('--dialogue-reveal', inkTextReveal(surface.reveal))
  }
  const update = timestamp => {
    frame = 0
    if (!canAnimate()) { lastFrame = 0; return }
    const dt = clamp(lastFrame ? (timestamp - lastFrame) / 1000 : 1 / 60, 0, .05)
    ambientTime += dt
    surface.step(dt)
    lastFrame = timestamp
    paint()
    frame = win.requestAnimationFrame(update)
  }
  const schedule = () => {
    if (canAnimate() && !frame) frame = win.requestAnimationFrame(update)
  }
  const measure = () => {
    if (!visible) return
    const width = element.offsetWidth, height = element.offsetHeight
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
    surface.resize(width, height, element.dataset.tail || (kind === 'npc' ? 'right' : 'left'), Number(element.dataset.tailY) || undefined)
    paint()
  }
  const release = event => {
    if (pointer === null || (event?.pointerId !== undefined && event.pointerId !== pointer.id)) return
    const id = pointer.id
    pointer = null
    if (element.hasPointerCapture(id)) element.releasePointerCapture(id)
    delete element.dataset.liquidHeld
    surface.release(); schedule()
  }
  const localPoint = event => {
    const rect = element.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }
  element.addEventListener('pointerdown', event => {
    if (!visible || kind === 'narrator' || reduce.matches || pointer !== null || !event.isPrimary || event.button !== 0) return
    // The next button and any future read-aloud controls retain their normal gestures.
    if (event.target.closest('button, a, input, [role="button"]')) return
    const point = localPoint(event)
    pointer = { id: event.pointerId }
    element.setPointerCapture(event.pointerId)
    element.dataset.liquidHeld = 'true'
    surface.press(point.x, point.y); schedule()
  })
  element.addEventListener('pointermove', event => {
    if (pointer?.id !== event.pointerId) return
    const point = localPoint(event)
    surface.drag(point.x, point.y); schedule()
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) element.addEventListener(type, release)
  win.addEventListener('blur', () => release())
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) {
      release(); win.cancelAnimationFrame(frame); frame = 0; lastFrame = 0
      // Freeze the current outline and opening progress, not just the idle phase.
      // A held pointer is released, then its recoil continues on return.
    } else schedule()
  })
  reduce.addEventListener('change', () => {
    release(); surface.stop(); win.cancelAnimationFrame(frame); frame = 0; lastFrame = 0
    ambientTime = 0
    if (visible) paint()
    schedule()
  })
  new win.ResizeObserver(measure).observe(element)
  // The live mascot anchor can flip sides while the bubble stays open.
  new win.MutationObserver(measure).observe(element, { attributes: true, attributeFilter: ['data-tail', 'data-tail-y'] })
  return {
    present() {
      const nextKind = element.dataset.kind
      const fresh = !visible || kind !== nextKind
      release()
      kind = nextKind; visible = true
      if (fresh) ambientTime = 0
      measure()
      surface.open(fresh, reduce.matches || kind === 'narrator')
      paint(); schedule()
    },
    hide() {
      release(); visible = false
      win.cancelAnimationFrame(frame); frame = 0; lastFrame = 0
      surface.stop()
    },
  }
}
