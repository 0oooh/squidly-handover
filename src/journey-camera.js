import { stepSpring } from './spring.js'
import { journeyStops, journeySize, journeyArtBounds } from './journey-data.js'

export const attachJourneyCamera = (world, viewport, media, { layout = null, onPaint = () => {} } = {}) => {
  const win = world.ownerDocument.defaultView
  const x = { value: 0, velocity: 0 }, y = { value: 0, velocity: 0 }, scale = { value: 1, velocity: 0 }
  let anchor = { x: 0, y: 0 }, selected = 0, overview = false
  let scaleTarget = 1
  let mode = 'chapter', panTarget = 0
  let frame = 0, previous = 0, active = false
  const pointFor = index => layout?.sections[index].center ?? ({ x: journeyStops[index].x * journeySize.width / 100, y: journeyStops[index].y * journeySize.height / 100 })
  const targetScale = () => {
    const width = viewport.clientWidth, height = viewport.clientHeight
    const short = height <= 540
    const art = layout?.bounds ?? journeyArtBounds
    const cover = Math.max(
      width * .5 / (anchor.x - art.left), width * .5 / (art.left + art.width - anchor.x),
      height * .48 / (anchor.y - art.top), height * .52 / (art.top + art.height - anchor.y),
    )
    if (layout) {
      const section = layout.sections[selected].bounds
      const desired = overview
        ? Math.min((width - 100) / layout.size.width, (height - 160) / 680)
        : mode === 'lesson'
          ? Math.min(1.3, (width - 60) / 460, (height - 140) / 560)
          : Math.min(1.2, (width - 90) / section.width, (height - 160) / section.height)
      return Math.max(.065, desired, cover)
    }
    const desired = overview
      // The art has generous empty margins. Keep the fixed-size pins apart
      // rather than shrinking those margins into a postage stamp in landscape.
      ? Math.max(.2, Math.min((width - 48) / journeySize.width, (height - (short ? 140 : 220)) / journeySize.height))
      // A landmark rises about 250 world pixels above its checkpoint. Reserve
      // room for the heading instead of enforcing a desktop minimum zoom.
      : Math.max(.2, Math.min(1.35, width / 650, (height * .48 - (short ? 76 : 112)) / 250))
    return Math.max(desired, cover)
  }
  const paint = () => {
    // The selected checkpoint's projection is always centre + (x, y).
    // Zoom cannot move it: its scale contribution is cancelled on this same frame.
    const tx = viewport.clientWidth / 2 + x.value - anchor.x * scale.value
    const ty = viewport.clientHeight * .48 + y.value - anchor.y * scale.value
    world.style.transform = `translate(${tx}px, ${ty}px) scale(${scale.value})`
    world.style.setProperty('--map-scale', scale.value)
    onPaint({ x: tx, y: ty, scale: scale.value })
  }
  const update = time => {
    const dt = previous ? (time - previous) / 1000 : 1 / 60
    previous = time
    for (const [spring, target] of [[x, panTarget], [y, 0], [scale, scaleTarget]]) {
      if (media.matches) { spring.value = target; spring.velocity = 0 }
      else stepSpring(spring, target, dt, 10)
    }
    paint()
    const moving = x.value !== panTarget || x.velocity || y.value || y.velocity || scale.value !== scaleTarget || scale.velocity
    frame = active && moving ? win.requestAnimationFrame(update) : 0
    if (!frame) previous = 0
  }
  const schedule = () => { if (active && !frame) frame = win.requestAnimationFrame(update) }
  const retarget = point => {
    // Re-express the live presentation AND its velocity around the new anchor.
    // No reset to a logical chapter position, including mid-zoom interruptions.
    for (const [axis, spring] of [['x', x], ['y', y]]) {
      const delta = point[axis] - anchor[axis]
      spring.value += delta * scale.value
      spring.velocity += delta * scale.velocity
    }
    anchor = { ...point }
    panTarget = 0
    scaleTarget = targetScale()
    schedule()
  }
  const boundPan = value => {
    if (!layout) return value
    const width = viewport.clientWidth
    const min = width / 2 + (anchor.x - layout.size.width - 140) * scale.value
    const max = (anchor.x + 140) * scale.value - width / 2
    return min > max ? (min + max) / 2 : Math.max(min, Math.min(max, value))
  }
  win.addEventListener('resize', () => { if (active) { scaleTarget = targetScale(); schedule() } })
  media.addEventListener('change', schedule)
  return {
    open(index) {
      active = true
      selected = index; overview = false; mode = 'chapter'; panTarget = 0; anchor = { ...pointFor(index) }
      x.value = y.value = x.velocity = y.velocity = 0
      scaleTarget = targetScale(); scale.value = scaleTarget * .94; scale.velocity = 0
      paint()
      schedule()
    },
    focus(index) { selected = index; overview = false; mode = 'chapter'; retarget(pointFor(selected)) },
    focusLesson(point, chapterIndex) { selected = chapterIndex; overview = false; mode = 'lesson'; retarget(point) },
    showAll() { overview = true; mode = 'whole'; const size = layout?.size ?? journeySize; retarget({ x: size.width / 2, y: size.height / 2 }) },
    beginPan() {
      mode = 'pan'; overview = false
      panTarget = x.value; x.velocity = 0
      anchor.y -= y.value / scale.value
      y.value = y.velocity = 0
      scaleTarget = scale.value; scale.velocity = 0
    },
    panBy(delta, immediate = false) {
      panTarget = boundPan(panTarget + delta)
      if (immediate) { x.value = panTarget; x.velocity = 0; paint() }
      else schedule()
    },
    endPan(velocity = 0) {
      x.velocity = media.matches ? 0 : Math.max(-1800, Math.min(1800, velocity))
      panTarget = boundPan(x.value + x.velocity * .16)
      schedule()
    },
    stop() { active = false; win.cancelAnimationFrame(frame); frame = previous = 0 },
  }
}
