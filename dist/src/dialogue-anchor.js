// Coordinates are local to the game, not the viewport or its preview frame.
// Share the protruding part of a side tail with the SVG outline.
export const sideReach = width => Math.min(44, width * .09)
const sideGap = body => 12 + Math.min(30, body.width * .15)
export const dialoguePlacement = (body, bubble, bounds, obstacle = null) => {
  const edge = 24, gap = 20, topInset = bounds.topInset ?? 76
  const faceX = body.left + body.width * .5
  const clear = (x, y, w, h) => !obstacle || x >= obstacle.right + 12 || x + w <= obstacle.left - 12
    || y >= obstacle.bottom + 12 || y + h <= obstacle.top - 12
  const candidates = [
    { tail: 'right', fraction: .985 },
    { tail: 'left', fraction: .015 },
    { tail: 'center', fraction: .445 },
  ]
  const choice = candidates.find(({ fraction }) => {
    const x = faceX - bubble.width * fraction
    return x >= edge && x + bubble.width <= bounds.width - edge
  }) ?? candidates[2]
  const left = Math.max(edge, Math.min(faceX - bubble.width * choice.fraction, bounds.width - bubble.width - edge))
  const above = body.top - bubble.height * 1.14 - gap
  if (above >= topInset && clear(left, above, bubble.width, bubble.height * 1.14)) {
    return { left, top: above, tail: choice.tail }
  }

  // Aim across at the face. When the header or checklist pushes the
  // bubble down, slide the tip up its side rather than following the box.
  const reach = sideReach(bubble.width), offset = sideGap(body) + reach
  const faceY = body.top + body.height * .54
  const bottomLimit = bounds.height - bubble.height - edge
  const margin = Math.min(42, bubble.height * .24)
  const sides = [
    { left: body.left - offset - bubble.width, tail: 'side-right' },
    { left: body.left + body.width + offset, tail: 'side-left' },
  ]
  for (const side of sides) {
    if (side.left < edge || side.left + bubble.width > bounds.width - edge) continue
    const x = side.left - (side.tail === 'side-left' ? reach : 0)
    let top = Math.max(topInset, Math.min(faceY - bubble.height * .55, bottomLimit))
    if (!clear(x, top, bubble.width + reach, bubble.height)) top = obstacle.bottom + 12
    if (top > bottomLimit || faceY < top + margin || faceY > top + bubble.height - margin) continue
    return { ...side, top, tailY: Math.round(faceY - top) }
  }

  // Narrow screens can have more room below than beside the actor. The tail
  // points upward here; its tip stops outside the body instead of crossing it.
  const below = Math.max(body.top + body.height + gap, topInset) + bubble.height * .14
  const belowClear = clear(left, below - bubble.height * .14, bubble.width, bubble.height * 1.14)
  if (belowClear && below + bubble.height <= bounds.height - edge) return { left, top: below, tail: `${choice.tail}-up` }
  // If no speech-tail placement fits, use a bounded caption at the roomier
  // edge. Do not point a fabricated tail into the actor or clip the controls.
  const captionTop = clear(left, topInset, bubble.width, bubble.height) ? topInset : obstacle.bottom + 12
  const topRoom = body.top - captionTop, bottomRoom = bounds.height - body.top - body.height
  const top = topRoom > bottomRoom ? captionTop : Math.max(topInset, bottomLimit)
  return { left, top, tail: 'none' }
}

export const dialogueWidth = (body, bounds, preferred) => {
  const sideRoom = Math.max(body.left, bounds.width - body.left - body.width) - 25 - sideGap(body) - sideReach(preferred)
  return Math.min(preferred, bounds.width - 48, sideRoom >= 260 ? sideRoom : preferred)
}

// Where the visible body sits inside a container that moves only when the
// speaker travels, as fractions of it. Measured once per bubble, so the idle
// float, breathing and arm motion never drag the bubble around.
export const relativeBox = (box, frame) => ({
  left: (box.left - frame.left) / (frame.width || 1), top: (box.top - frame.top) / (frame.height || 1),
  width: box.width / (frame.width || 1), height: box.height / (frame.height || 1),
})
export const placeRelative = (fit, frame) => ({
  left: frame.left + fit.left * frame.width, top: frame.top + fit.top * frame.height,
  width: fit.width * frame.width, height: fit.height * frame.height,
})

export const placementClearOf = dialoguePlacement
