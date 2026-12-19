// Follow-through layered on the authored poses: a ripple that runs down each
// arm, arm tips that trail behind when the body travels, and the pointed top
// of the mantle leaning back the same way. Each springs back, a little past
// centre, when the body stops. Display-only; gameplay never reads it.
const limit = (value, max) => Math.max(-max, Math.min(max, value))
// The top is stiffer and lighter than the arms, so the two settle out of step.
const springs = { x: [90, 7, 2.8], y: [90, 7, 2.8], top: [70, 6, 1] }

export const createFollowThrough = () => {
  const tip = { x: 0, y: 0, top: 0, vx: 0, vy: 0, vtop: 0 }
  let last = null, phase = 0
  return {
    // `at` is the body's position in rig units, so the same swim reads the
    // same at every screen size.
    sample(pose, timestamp, at) {
      const seconds = last ? Math.min(.064, Math.max(0, (timestamp - last.time) / 1000)) : 0
      let speed = { x: 0, y: 0 }
      // A cut to another scene or a resize is not a swim: no kick from a jump.
      if (seconds && Math.hypot(at.x - last.x, at.y - last.y) < 120) {
        speed = { x: (at.x - last.x) / seconds, y: (at.y - last.y) / seconds }
      }
      last = { time: timestamp, ...at }
      const steps = Math.max(1, Math.ceil(seconds / .008)), step = seconds / steps
      for (let index = 0; index < steps; index++) for (const [axis, [stiffness, damping, drag]] of Object.entries(springs)) {
        tip[`v${axis}`] += (-stiffness * tip[axis] - damping * tip[`v${axis}`] - drag * speed[axis === 'top' ? 'x' : axis]) * step
        tip[axis] += tip[`v${axis}`] * step
      }
      // Arms beat faster while swimming than while hovering in place.
      phase += seconds * (3.4 + Math.min(1, Math.hypot(speed.x, speed.y) / 500) * 3.6)
      return {
        ...pose,
        body: { ...pose.body, lean: limit(tip.top, 12) },
        tentacles: { ...pose.tentacles, trail: { x: limit(tip.x, 30), y: limit(tip.y, 16) }, ripple: phase },
      }
    },
  }
}

// Centre of the mascot box in rig units (its SVG is 560 units wide).
export const rigPosition = element => {
  const rect = element.getBoundingClientRect(), unit = 560 / (rect.width || 560)
  return { x: (rect.left + rect.width / 2) * unit, y: (rect.top + rect.height / 2) * unit }
}
