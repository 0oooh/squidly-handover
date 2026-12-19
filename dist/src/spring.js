// Exact critically damped spring. Retargeting preserves both position and velocity.
export const stepSpring = (spring, target, seconds, omega = 22) => {
  const dt = Math.min(0.064, Math.max(0, seconds))
  const offset = spring.value - target
  const carried = spring.velocity + omega * offset
  const decay = Math.exp(-omega * dt)
  spring.value = target + (offset + carried * dt) * decay
  spring.velocity = (spring.velocity - omega * carried * dt) * decay
  if (Math.abs(spring.value - target) < 0.0001 && Math.abs(spring.velocity) < 0.001) {
    spring.value = target
    spring.velocity = 0
  }
  return spring.value
}

// Expand the hovered card and its neighbours while preserving the row's centre.
export const dockRow = (widths, hoveredIndex, enabled = widths.map(() => true)) => {
  const amounts = widths.map((_, index) => !enabled[index] ? 0 : index === hoveredIndex ? 1 : Math.abs(index - hoveredIndex) === 1 ? 0.22 : 0)
  const extra = widths.map((width, index) => width * 0.16 * amounts[index])
  let cursor = -extra.reduce((total, width) => total + width, 0) / 2
  return extra.map((width, index) => {
    const shift = cursor + width / 2
    cursor += width
    return { hover: amounts[index], shift }
  })
}
