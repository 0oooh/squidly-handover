// A display-only skin: all coordinates still pass through the existing rig
// and optional jelly deformation. No timers, poses or animation data live here.
const NS = 'http://www.w3.org/2000/svg'
const clamp = (n, low = 0, high = 1) => Math.max(low, Math.min(high, n))
const number = n => Number(n.toFixed(3))
let instance = 0

const ellipse = (cx, cy, rx, ry, angle = 0) => Array.from({ length: 32 }, (_, i) => {
  const t = i * Math.PI / 16, x = Math.cos(t) * rx, y = Math.sin(t) * ry
  return [cx + x * Math.cos(angle) - y * Math.sin(angle), cy + x * Math.sin(angle) + y * Math.cos(angle)]
})
const curve = (start, segments) => {
  const points = [start]
  let from = start
  for (const [a, b, end] of segments) {
    for (let i = 1; i <= 12; i++) {
      const t = i / 12, u = 1 - t
      points.push([0, 1].map(k => u ** 3 * from[k] + 3 * u * u * t * a[k] + 3 * u * t * t * b[k] + t ** 3 * end[k]))
    }
    from = end
  }
  return points
}
// The mantle continues into the front arms: no separate round belly seam.
const silhouetteSegments = [
  [[-16, -120], [-64, -90], [-86, -47]],
  [[-106, -9], [-103, 39], [-97, 73]],
  [[-98, 99], [-114, 130], [-98, 143]],
  [[-84, 153], [-69, 140], [-64, 122]],
  [[-61, 112], [-57, 113], [-58, 124]],
  [[-61, 143], [-60, 163], [-44, 167]],
  [[-26, 171], [-19, 149], [-17, 131]],
  [[-16, 121], [-11, 121], [-10, 131]],
  [[-7, 149], [1, 167], [17, 164]],
  [[34, 162], [36, 143], [35, 125]],
  [[34, 115], [39, 114], [43, 124]],
  [[54, 145], [70, 154], [83, 141]],
  [[96, 129], [101, 101], [98, 76]],
  [[102, 53], [106, 32], [102, 10]],
  [[93, -39], [55, -70], [32, -98]],
  [[21, -112], [25, -135], [6, -128]],
]
const crown = [6, -128]
const silhouette = curve(crown, silhouetteSegments)
// Rear arms sit a clear step darker than the body so the two layers never merge.
const darken = (hex, amount) => `#${[1, 3, 5].map(i =>
  Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - amount)).toString(16).padStart(2, '0')).join('')}`
// Round off a tip shared by two segments: stop `back` units short of the
// point on each side and bridge with a soft cap, about as round as the gaps
// between the arms. Tangents carry through, so the outline has no kink.
const roundTip = ([c1, before, tip], leave, back) => {
  const along = (to, distance) => {
    const dx = to[0] - tip[0], dy = to[1] - tip[1], length = Math.hypot(dx, dy)
    return [tip[0] + dx / length * distance, tip[1] + dy / length * distance]
  }
  return [[c1, before, along(before, back)], [along(before, back * .3), along(leave[0], back * .3), along(leave[0], back)]]
}
// Same mantle and crotches; the four arms run longer and taper to a narrow tip.
const pointedArms = Object.fromEntries([
  [3, [[-99, 102], [-112, 138], [-108, 162]], [[-101, 147], [-76, 144], [-64, 122]]],
  [6, [[-61, 144], [-56, 165], [-50, 181]], [[-45, 166], [-22, 150], [-17, 131]]],
  [9, [[-9, 149], [10, 165], [20, 179]], [[24, 163], [36, 146], [35, 125]]],
  [12, [[50, 141], [84, 146], [96, 162]], [[99, 147], [101, 110], [98, 76]]],
].flatMap(([index, approach, leave]) => [[index, roundTip(approach, leave, 12)], [index + 1, [leave]]]))
const pointedSilhouette = curve(crown, silhouetteSegments.flatMap((segment, i) => pointedArms[i + 1] ?? [segment]))
// A second pointed style: the sides slope inward along the whole arm, rather
// than keeping a full, rounded lobe and pinching only its end. A tiny soft cap
// keeps the tapered tips friendly without creating another bulb at the bottom.
const taperedArms = Object.fromEntries([
  [3, [[-96, 105], [-92, 140], [-93, 158]], [[-87, 148], [-71, 126], [-64, 122]]],
  [6, [[-55, 142], [-47, 163], [-43, 179]], [[-38, 163], [-24, 143], [-17, 131]]],
  [9, [[-5, 144], [9, 161], [17, 177]], [[21, 161], [31, 141], [35, 125]]],
  [12, [[55, 137], [75, 148], [83, 160]], [[89, 142], [95, 105], [98, 76]]],
].flatMap(([index, approach, leave]) => [[index, roundTip(approach, leave, 3)], [index + 1, [leave]]]))
const taperedSilhouette = curve(crown, silhouetteSegments.flatMap((segment, i) => taperedArms[i + 1] ?? [segment]))
const sheen = curve([9, -125], [
  [[20, -127], [16, -113], [28, -99]],
  [[58, -60], [87, -42], [94, 10]],
  [[79, -31], [57, -47], [32, -76]],
  [[14, -96], [3, -115], [9, -125]],
])

export const buildSketchScene = (appearance, pose, project) => {
  const sx = appearance.bodyWidth / 220, sy = appearance.bodyHeight / 270
  // Optional follow-through for the mantle's pointed top: `lean` is how far
  // the very tip lags sideways (rig units). It fades out well above the face.
  const lean = pose.body.lean ?? 0
  const path = (points, close = true, width = sx) => points.map((point, i) => {
    const top = clamp((-30 - point[1]) / 98)
    const p = project([(point[0] + lean * top * top) * width, point[1] * sy])
    return `${i ? 'L' : 'M'} ${number(p.x)} ${number(p.y)}`
  }).join(' ') + (close ? ' Z' : '')
  // Broaden the mantle and limbs together without stretching the round pupils.
  const bodyPath = points => path(points, true, sx * 1.05)
  const offsets = pose.tentacles.offsets
  const spread = appearance.tentacleSpread / .818 + pose.tentacles.spread
  const tapered = appearance.tentacleTips === 'tapered'
  const pointed = tapered || appearance.tentacleTips === 'pointed'
  // Optional follow-through, supplied by the host as plain pose data: `trail`
  // is how far the tips lag behind the body (rig units) and `ripple` the phase
  // of a wave running down each arm. Both bend the arms progressively towards
  // the tip and never touch the expression channels or the face they drive.
  const trail = pose.tentacles.trail ?? { x: 0, y: 0 }
  const ripple = pose.tentacles.ripple
  const armLength = pointed ? 90 : 75
  const arm = rearPhase => ([x, y]) => {
    const lower = clamp((y - 80) / 60)
    const weight = clamp(Math.abs(x) / 65)
    const blend = weight * weight * (3 - 2 * weight)
    const drive = offsets[1] * (1 - blend) + offsets[x < 0 ? 0 : 2] * blend
    const reach = clamp((y - 92) / armLength)
    // Each arm keeps one phase across its width (crotches at these rest x).
    const phase = rearPhase ?? (x < -61 ? 0 : x < -13 ? 1.9 : x < 38 ? 3.8 : 5.7)
    const wave = ripple === undefined ? 0 : Math.sin(ripple - reach * 2.6 + phase) * (pointed ? 6 : 3.5) * reach ** 1.3
    return [x + (x * (spread - 1) + drive * 42) * lower + trail.x * reach ** 1.6 * (rearPhase === undefined ? 1 : 1.25) + wave,
      y + (Math.abs(drive) * 12 + (appearance.tentacleLength / 104 - 1) * 42) * lower + trail.y * reach * reach]
  }
  const armPoint = arm()
  // Two shaded rear arms show through the front-arm gaps. Their roots stay
  // well inside the mantle, and they share its deformation at every point.
  const tentacles = [[-59, -11, 1], [39, 11, 4.8]].map(([x, lean, phase]) => bodyPath(curve([x - 15, 90], [
    ...(tapered
      ? [...roundTip([[x - 12, 119], [x + lean - 4, 152], [x + lean, 166]], [[x + lean + 4, 151], [x + 12, 119], [x + 15, 90]], 3),
        [[x + lean + 4, 151], [x + 12, 119], [x + 15, 90]]]
      : pointed
      ? [...roundTip([[x - 21, 119], [x - 18, 142], [x + lean, 164]], [[x + lean + 13, 151], [x + 19, 125], [x + 15, 90]], 10),
        [[x + lean + 13, 151], [x + 19, 125], [x + 15, 90]]]
      : [[[x - 17, 113], [x - 11, 142], [x, 146]], [[x + 11, 148], [x + 18, 119], [x + 15, 90]]]),
    [[x + 6, 85], [x - 6, 85], [x - 15, 90]],
  ]).map(arm(phase))))
  const fins = [-1, 1].map((side, index) => {
    const drive = offsets[index * 2]
    return bodyPath(curve([83, 41], [
      [[98, 37], [114, 10], [128, 24]],
      [[143, 40], [117, 81], [88, 83]],
      [[77, 78], [78, 48], [83, 41]],
    ]).map(([x, y]) => [side * (x + pose.tentacles.spread * 32), y + drive * 85 + (index ? -10 : 8)]))
  })
  // Compression alone (for example a jelly drag) must not become a smile.
  const joy = clamp(-offsets[1] * 3 + pose.body.squash * 5 * clamp(-offsets[1] / .1))
  const happyEyes = clamp((joy - .42) / .28)
  const surprise = clamp(((pose.eyes.left.width + pose.eyes.right.width) / 2 - 1.32) / .23) * clamp(pose.tentacles.spread / .16)
  // Pointer tracking owns pitch, so retain the sad face as the head turns.
  const sadness = clamp((offsets[1] - .08) / .09) * clamp((pose.eyes.right.rotation - pose.eyes.left.rotation) / 16)
  // Eyes tilted this far (an angry pose, whatever the head does) are cross:
  // the same closed, downturned mouth as sadness, never the open smile.
  const anger = clamp((pose.eyes.right.rotation - pose.eyes.left.rotation - 24) / 24)
  const eyes = ['left', 'right'].map((side, index) => {
    const eye = pose.eyes[side], x = (index ? 33 : -33) + eye.x, y = (index ? 14 : 17) + eye.y
    // The original rig scales a solid dot. Keep room for a pupil in held
    // expressions, reserving the bottom of that range for an actual blink.
    const openness = 1 + (clamp(eye.height, .34, 1.4) - 1) * .25
    const openAmount = clamp((eye.height - .12) / .16) * (1 - happyEyes)
    const whiteOpacity = clamp((openAmount - .29) / .16)
    const lidOpacity = clamp((.29 - openAmount) / .14)
    const angle = eye.rotation * Math.PI / 360
    const rx = 25 + (clamp(eye.width, .7, 1.32) - 1) * 7
    const ry = (28 * openness + surprise * 5) * openAmount
    // Both eyes track the same target. Leave a crescent of white even at
    // the corners of the screen, with the pupil clipped only during a blink.
    const gx = pose.gaze.x * .54 + (index ? -1 : 1), gy = pose.gaze.y * .55 + 1
    const travel = Math.max(1, Math.hypot(gx, gy) / Math.max(1, Math.min(rx, ry) - 18.5))
    const px = x + gx / travel, py = y + gy / travel
    const eyePath = path(ellipse(x, y, rx, ry, angle))
    // Sadness raises the inner end, anger drops it and flattens the arc.
    const inward = index ? -1 : 1, lift = sadness * 6 - anger * 7, arch = 4.5 * (1 - anger * .7)
    const browY = y - 28 * openness - surprise * 5 - 10
    const outer = [x - inward * 15, browY + lift / 2], inner = [x + inward * 15, browY - lift / 2]
    const along = t => [outer[0] + (inner[0] - outer[0]) * t, outer[1] + (inner[1] - outer[1]) * t - arch * 4 / 3]
    const center = project([x * sx, y * sy])
    return {
      side, path: eyePath, x: center.x, y: center.y, width: rx * 2, height: ry * 2, opacity: whiteOpacity, lidOpacity,
      pupil: path(ellipse(px, py, 16.5, 16.5)),
      glint: path(ellipse(px - 5, py - 7, 3, 3)),
      lid: path(curve([x - 17, y + 3], [[[x - 8, y - 11], [x + 8, y - 11], [x + 17, y + 3]]]), false),
      brow: path(curve(outer, [[along(1 / 3), along(2 / 3), inner]]), false),
    }
  })
  const frown = Math.max(sadness, anger)
  // Width stays constant through blinks, so a blink never moves the mouth.
  const pondering = clamp((pose.eyes.left.width - pose.eyes.right.width - .1) * 10)
  const mouthY = 52 + frown * 4 - joy * 4
  const half = 18 + joy * 4 - surprise * 10 - frown * 3 - pondering * 6
  const depth = 21 + joy * 9 - surprise * 6 - pondering * 15
  const mouth = path(curve([-half, mouthY + frown * 8], [
    [[-half * .45, mouthY + 5 - frown * 14 - surprise * 16], [half * .45, mouthY + 5 - frown * 14 - surprise * 16], [half, mouthY + frown * 8]],
    [[half * 1.05, mouthY + (depth + 7) * (1 - frown)], [-half * 1.05, mouthY + (depth + 7) * (1 - frown)], [-half, mouthY + frown * 8]],
  ]))
  const tongue = path(ellipse(1, mouthY + depth * .96, half * .72, depth * .35))
  // Carry the shared grain with the rig instead of sliding the body through a
  // screen-fixed pattern. Sample the local basis after the same point modifier.
  const origin = project([0, 0]), basisX = project([10 * sx, 0]), basisY = project([0, 10 * sy])
  const grainTransform = `matrix(${[
    (basisX.x - origin.x) / 10, (basisX.y - origin.y) / 10,
    (basisY.x - origin.x) / 10, (basisY.y - origin.y) / 10, origin.x, origin.y,
  ].map(number).join(' ')})`
  return {
    skin: 'sketch', viewBox: '0 0 560 560', body: bodyPath((tapered ? taperedSilhouette : pointed ? pointedSilhouette : silhouette).map(armPoint)), highlight: bodyPath(sheen), grainTransform,
    tentacles, fins, eyes, mouth, tongue, tongueOpacity: (1 - frown) * clamp(joy + .8) * (1 - surprise) * (1 - pondering),
    browOpacity: (1 - happyEyes) * Math.max(sadness, clamp(Math.abs(pose.eyes.left.rotation - pose.eyes.right.rotation) / 35) * .7),
    colors: { body: appearance.bodyColor, shade: appearance.bodyShade, rear: darken(appearance.bodyShade, .3), rearDeep: darken(appearance.bodyShade, .46), eye: appearance.eyeColor, background: appearance.stageColor },
    shadow: { cx: 280 + pose.body.yaw * .08, cy: 475, rx: appearance.bodyWidth * .5 * 1.28 * .78, ry: 17 },
  }
}

export const createSketchSvg = (document, appearance, pose, buildScene) => {
  const prefix = `squidly-sketch-${++instance}`
  const node = (tag, attributes = {}) => {
    const result = document.createElementNS(NS, tag)
    for (const [key, value] of Object.entries(attributes)) result.setAttribute(key, String(value))
    return result
  }
  const svg = node('svg', { viewBox: '0 0 560 560', xmlns: NS, role: 'img', 'aria-label': 'Animated Squidly mascot', class: 'squidly-mascot', 'data-skin': 'sketch' })
  const defs = node('defs')
  const gradient = (name, stops, attributes = {}) => {
    const paint = node(attributes.r ? 'radialGradient' : 'linearGradient', { id: `${prefix}-${name}`, ...attributes })
    const nodes = stops.map(([offset, color, opacity = 1]) => node('stop', { offset, 'stop-color': color, 'stop-opacity': opacity }))
    paint.append(...nodes); defs.append(paint); return nodes
  }
  const bodyStops = gradient('body', [['0%', '#cc95f6'], ['56%', appearance.bodyColor], ['100%', appearance.bodyShade]], { cx: '63%', cy: '31%', r: '72%' })
  const limbStops = gradient('limb', [['0%', appearance.bodyColor], ['100%', appearance.bodyShade]], { x1: '50%', y1: '0%', x2: '50%', y2: '90%' })
  const rearStops = gradient('rear', [['0%', appearance.bodyShade], ['100%', appearance.bodyShade]], { x1: '50%', y1: '0%', x2: '50%', y2: '100%' })
  gradient('sheen', [['0%', '#ffbbdd', .48], ['100%', '#f5c4fa', 0]], { x1: '10%', y1: '0%', x2: '85%', y2: '100%' })
  const grain = node('pattern', { id: `${prefix}-grain`, width: 39, height: 43, patternUnits: 'userSpaceOnUse' })
  // Fixed vector stipple, not animated noise or a costly full-surface filter.
  for (let i = 0; i < 22; i++) grain.append(node('ellipse', {
    cx: (i * 17.31) % 39, cy: (i * 23.17) % 43, rx: .45 + i % 3 * .22, ry: .8 + i % 4 * .25,
    fill: i % 3 ? '#f5d5ff' : '#5c2e9b', opacity: i % 3 ? .09 : .05,
    transform: `rotate(-24 ${(i * 17.31) % 39} ${(i * 23.17) % 43})`,
  }))
  defs.append(grain)
  const blur = node('filter', { id: `${prefix}-shadow`, x: '-30%', y: '-180%', width: '160%', height: '460%' })
  blur.append(node('feGaussianBlur', { stdDeviation: 13 })); defs.append(blur)
  const shadow = node('ellipse', { fill: '#000', opacity: .2, filter: `url(#${prefix}-shadow)` })
  const group = node('g'), shapes = []
  const layer = (key, fill, extra = {}) => {
    const part = node('path', { fill, ...extra }); group.append(part); shapes.push({ key, part }); return part
  }
  const paintedPart = (key, paint) => {
    const part = layer(key, `url(#${prefix}-${paint})`, { class: 'mascot-skin' })
    layer(key, `url(#${prefix}-grain)`, { 'pointer-events': 'none' })
    return part
  }
  const fins = [0, 1].map(i => paintedPart(`fins.${i}`, 'limb'))
  const tentacles = [0, 1].map(i => paintedPart(`tentacles.${i}`, 'rear'))
  const body = paintedPart('body', 'body')
  layer('highlight', `url(#${prefix}-sheen)`, { 'pointer-events': 'none' })
  const eyeNodes = [0, 1].map(i => {
    const clip = node('clipPath', { id: `${prefix}-eye-${i}` }), clipPath = node('path')
    clip.append(clipPath); defs.append(clip)
    const white = layer(`eyes.${i}.path`, '#fff7ef')
    const pupil = layer(`eyes.${i}.pupil`, appearance.eyeColor, { 'clip-path': `url(#${prefix}-eye-${i})` })
    const glint = layer(`eyes.${i}.glint`, '#fffaf6', { opacity: 0, 'clip-path': `url(#${prefix}-eye-${i})` })
    const lid = layer(`eyes.${i}.lid`, 'none', { stroke: appearance.eyeColor, 'stroke-width': 6.5, 'stroke-linecap': 'round' })
    const brow = layer(`eyes.${i}.brow`, 'none', { stroke: '#744698', 'stroke-width': 4, 'stroke-linecap': 'round' })
    return { white, pupil, glint, lid, brow, clipPath }
  })
  const mouth = layer('mouth', appearance.eyeColor)
  const mouthClip = node('clipPath', { id: `${prefix}-mouth` }), mouthClipPath = node('path')
  mouthClip.append(mouthClipPath); defs.append(mouthClip)
  const tongue = layer('tongue', '#df748f', { 'clip-path': `url(#${prefix}-mouth)` })
  svg.append(defs, shadow, group)
  const update = (nextAppearance, nextPose, modifyPoint) => {
    const scene = buildScene(nextAppearance, nextPose, modifyPoint)
    grain.setAttribute('patternTransform', scene.grainTransform)
    for (const { key, part } of shapes) part.setAttribute('d', key.split('.').reduce((value, field) => value[field], scene))
    for (const [key, value] of Object.entries(scene.shadow)) shadow.setAttribute(key, value)
    bodyStops[1].setAttribute('stop-color', scene.colors.body); bodyStops[2].setAttribute('stop-color', scene.colors.shade)
    limbStops[0].setAttribute('stop-color', scene.colors.body); limbStops[1].setAttribute('stop-color', scene.colors.shade)
    rearStops[0].setAttribute('stop-color', scene.colors.rearDeep); rearStops[1].setAttribute('stop-color', scene.colors.rear)
    eyeNodes.forEach(({ white, pupil, glint, lid, brow, clipPath }, i) => {
      const opacity = scene.eyes[i].opacity
      white.setAttribute('opacity', opacity); pupil.setAttribute('opacity', opacity); glint.setAttribute('opacity', opacity * .85)
      pupil.setAttribute('fill', scene.colors.eye); lid.setAttribute('stroke', scene.colors.eye)
      clipPath.setAttribute('d', scene.eyes[i].path)
      lid.setAttribute('opacity', scene.eyes[i].lidOpacity); brow.setAttribute('opacity', scene.browOpacity)
    })
    mouth.setAttribute('fill', scene.colors.eye); mouthClipPath.setAttribute('d', scene.mouth)
    tongue.setAttribute('opacity', scene.tongueOpacity)
  }
  update(appearance, pose)
  return { svg, nodes: { body, bodyGroup: group, fins, tentacles, eyes: eyeNodes.map(eye => eye.pupil), shadow }, update }
}
