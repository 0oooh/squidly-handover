import { buildSketchScene, createSketchSvg } from './sketch-skin.js'

const SVG_NS = 'http://www.w3.org/2000/svg'
const VIEWBOX = { width: 560, height: 560 }
const CHARACTER_SCALE = 1.28
const CAMERA_DISTANCE = 650
let rendererCount = 0

const n = value => Number((Number.isFinite(value) ? value : 0).toFixed(3))
const radians = degrees => (degrees * Math.PI) / 180

const rotate = ([x, y, z], pose) => {
  const pitch = radians(pose.body.pitch)
  const yaw = radians(pose.body.yaw)
  const roll = radians(pose.body.roll)
  const afterPitch = [
    x,
    y * Math.cos(pitch) - z * Math.sin(pitch),
    y * Math.sin(pitch) + z * Math.cos(pitch),
  ]
  const afterYaw = [
    afterPitch[0] * Math.cos(yaw) + afterPitch[2] * Math.sin(yaw),
    afterPitch[1],
    -afterPitch[0] * Math.sin(yaw) + afterPitch[2] * Math.cos(yaw),
  ]
  return [
    afterYaw[0] * Math.cos(roll) - afterYaw[1] * Math.sin(roll),
    afterYaw[0] * Math.sin(roll) + afterYaw[1] * Math.cos(roll),
    afterYaw[2],
  ]
}

const project = (point, pose) => {
  const squashed = [point[0], point[1] * (1 - pose.body.squash), point[2]]
  const [x, y, z] = rotate(squashed, pose)
  const perspective = CAMERA_DISTANCE / (CAMERA_DISTANCE - z)
  return {
    x: VIEWBOX.width / 2 + x * CHARACTER_SCALE * perspective,
    y: 224 + y * CHARACTER_SCALE * perspective + pose.body.lift,
    z,
  }
}

const smoothClosedPath = points => {
  if (points.length < 3) return ''
  const at = index => points[(index + points.length) % points.length]
  const start = {
    x: (at(-1).x + at(0).x) / 2,
    y: (at(-1).y + at(0).y) / 2,
  }
  let path = `M ${n(start.x)} ${n(start.y)}`
  for (let index = 0; index < points.length; index += 1) {
    const current = at(index)
    const next = at(index + 1)
    const midpoint = {
      x: (current.x + next.x) / 2,
      y: (current.y + next.y) / 2,
    }
    path += ` Q ${n(current.x)} ${n(current.y)}, ${n(midpoint.x)} ${n(midpoint.y)}`
  }
  return `${path} Z`
}

const projectedSolidPath = ({ radii, center = [0, 0, 0], straightHalf = 0 }, pose) => {
  const squash = 1 - pose.body.squash
  const basisX = rotate([1, 0, 0], pose)
  const basisY = rotate([0, squash, 0], pose)
  const basisZ = rotate([0, 0, 1], pose)
  const rotatedCenter = rotate([center[0], center[1] * squash, center[2]], pose)
  const columns = [
    [basisX[0] * radii[0], basisX[1] * radii[0]],
    [basisY[0] * radii[1], basisY[1] * radii[1]],
    [basisZ[0] * radii[2], basisZ[1] * radii[2]],
  ]
  const qxx = columns.reduce((total, column) => total + column[0] ** 2, 0)
  const qxy = columns.reduce((total, column) => total + column[0] * column[1], 0)
  const qyy = columns.reduce((total, column) => total + column[1] ** 2, 0)
  const axis = [basisY[0] * straightHalf, basisY[1] * straightHalf]
  const perspective = CAMERA_DISTANCE / (CAMERA_DISTANCE - rotatedCenter[2])

  const outline = Array.from({ length: 96 }, (_, index) => {
    const angle = (index / 96) * Math.PI * 2
    const direction = [Math.cos(angle), Math.sin(angle)]
    const qDirection = [
      qxx * direction[0] + qxy * direction[1],
      qxy * direction[0] + qyy * direction[1],
    ]
    const denominator = Math.sqrt(
      direction[0] * qDirection[0] + direction[1] * qDirection[1],
    ) || 1
    const axisDot = direction[0] * axis[0] + direction[1] * axis[1]
    const axisDirection = Math.abs(axisDot) < 1e-8 ? 0 : Math.sign(axisDot)
    return {
      x:
        VIEWBOX.width / 2 +
        (rotatedCenter[0] + qDirection[0] / denominator + axis[0] * axisDirection) *
          CHARACTER_SCALE *
          perspective,
      y:
        224 +
        (rotatedCenter[1] + qDirection[1] / denominator + axis[1] * axisDirection) *
          CHARACTER_SCALE *
          perspective +
        pose.body.lift,
    }
  })
  return smoothClosedPath(outline)
}

const roundedRectPoints = (width, height) => {
  const halfWidth = width / 2
  const halfHeight = height / 2
  const radius = Math.min(halfWidth, halfHeight)
  const corners = [
    { x: -halfWidth + radius, y: -halfHeight + radius, start: Math.PI },
    { x: halfWidth - radius, y: -halfHeight + radius, start: Math.PI * 1.5 },
    { x: halfWidth - radius, y: halfHeight - radius, start: 0 },
    { x: -halfWidth + radius, y: halfHeight - radius, start: Math.PI * 0.5 },
  ]
  return corners.flatMap(corner =>
    Array.from({ length: 6 }, (_, index) => {
      const angle = corner.start + (Math.PI / 2) * (index / 5)
      return [corner.x + Math.cos(angle) * radius, corner.y + Math.sin(angle) * radius]
    }),
  )
}

const capsuleSurfaceZ = (x, y, width, height, depth) => {
  const radius = width / 2
  const straightHalf = Math.max(0, (height - width) / 2)
  const capDistance = Math.max(0, Math.abs(y) - straightHalf)
  const radiusScale = Math.sqrt(Math.max(0, 1 - (capDistance / radius) ** 2))
  const horizontalRadius = Math.max(0.001, radius * radiusScale)
  const depthRadius = (depth / 2) * radiusScale
  return depthRadius * Math.sqrt(Math.max(0, 1 - (x / horizontalRadius) ** 2))
}

const eyeScene = (appearance, pose, side) => {
  const eye = pose.eyes[side]
  const direction = side === 'left' ? -1 : 1
  const centerX = direction * appearance.eyeSpacing / 2 + pose.gaze.x + eye.x
  const centerY = -7 + pose.gaze.y + eye.y
  const width = Math.max(2, appearance.eyeWidth * eye.width)
  const height = Math.max(2, appearance.eyeHeight * eye.height)
  const angle = radians(eye.rotation)
  const bodyDepth = appearance.bodyWidth * (150 / 220)
  const projected = roundedRectPoints(width, height).map(([x, y]) => {
    const rotatedX = x * Math.cos(angle) - y * Math.sin(angle)
    const rotatedY = x * Math.sin(angle) + y * Math.cos(angle)
    const surfaceX = centerX + rotatedX
    const surfaceY = centerY + rotatedY
    const surfaceZ = capsuleSurfaceZ(
      surfaceX,
      surfaceY,
      appearance.bodyWidth,
      appearance.bodyHeight,
      bodyDepth,
    )
    return project([surfaceX, surfaceY, surfaceZ + 1.4], pose)
  })
  const xs = projected.map(point => point.x)
  const ys = projected.map(point => point.y)
  return {
    side,
    path: smoothClosedPath(projected),
    x: n((Math.min(...xs) + Math.max(...xs)) / 2),
    y: n((Math.min(...ys) + Math.max(...ys)) / 2),
    width: n(Math.max(...xs) - Math.min(...xs)),
    height: n(Math.max(...ys) - Math.min(...ys)),
    transform: 'projected',
  }
}

const riggedPoint = ([x, y], appearance, pose) => {
  const yawScale = Math.max(0.8, 1 - Math.abs(pose.body.yaw) * 0.005)
  const pitchScale = Math.max(0.9, 1 - Math.abs(pose.body.pitch) * 0.0025)
  const verticalProgress = y / Math.max(1, appearance.bodyHeight / 2)
  const bentX = x * yawScale + pose.body.yaw * verticalProgress * 0.18
  const bentY = y * (1 - pose.body.squash) * pitchScale
  const roll = radians(pose.body.roll)
  return {
    x:
      VIEWBOX.width / 2 +
      (bentX * Math.cos(roll) - bentY * Math.sin(roll)) * CHARACTER_SCALE +
      pose.body.yaw * 0.16,
    y:
      224 +
      (bentX * Math.sin(roll) + bentY * Math.cos(roll)) * CHARACTER_SCALE +
      pose.body.lift,
  }
}

const capsuleOutline2D = (width, height) => {
  const radius = width / 2
  const straightHalf = Math.max(0, (height - width) / 2)
  return Array.from({ length: 96 }, (_, index) => {
    const angle = (index / 96) * Math.PI * 2
    const sine = Math.sin(angle)
    return [
      radius * Math.cos(angle),
      radius * sine + (Math.abs(sine) < 1e-8 ? 0 : Math.sign(sine)) * straightHalf,
    ]
  })
}

const ellipseOutline2D = (width, height, center, rotation = 0) => {
  const sine = Math.sin(rotation)
  const cosine = Math.cos(rotation)
  return Array.from({ length: 72 }, (_, index) => {
    const angle = (index / 72) * Math.PI * 2
    const x = (width / 2) * Math.cos(angle)
    const y = (height / 2) * Math.sin(angle)
    return [
      center[0] + x * cosine - y * sine,
      center[1] + x * sine + y * cosine,
    ]
  })
}

const riggedEyeScene = (appearance, pose, side, modifyPoint) => {
  const eye = pose.eyes[side]
  const direction = side === 'left' ? -1 : 1
  const center = [
    direction * appearance.eyeSpacing / 2 + pose.gaze.x + eye.x,
    -7 + pose.gaze.y + eye.y,
  ]
  const angle = radians(eye.rotation)
  const sine = Math.sin(angle)
  const cosine = Math.cos(angle)
  const eyeProjection =
    CAMERA_DISTANCE /
    (CAMERA_DISTANCE - (appearance.bodyWidth * (150 / 220)) / 2)
  const projected = roundedRectPoints(
    Math.max(2, appearance.eyeWidth * eye.width),
    Math.max(2, appearance.eyeHeight * eye.height),
  ).map(([x, y]) =>
    riggedPoint(
      [center[0] + x * cosine - y * sine, center[1] + x * sine + y * cosine],
      appearance,
      pose,
    ),
  ).map(point => ({
    x: VIEWBOX.width / 2 + (point.x - VIEWBOX.width / 2) * eyeProjection,
    y: 224 + (point.y - 224 - pose.body.lift) * eyeProjection + pose.body.lift,
  })).map(modifyPoint)
  const xs = projected.map(point => point.x)
  const ys = projected.map(point => point.y)
  return {
    side,
    path: smoothClosedPath(projected),
    x: n((Math.min(...xs) + Math.max(...xs)) / 2),
    y: n((Math.min(...ys) + Math.max(...ys)) / 2),
    width: n(Math.max(...xs) - Math.min(...xs)),
    height: n(Math.max(...ys) - Math.min(...ys)),
    transform: 'rigged',
  }
}

const buildRigged2DScene = (appearance, pose, modifyPoint) => {
  const rearProjection = CAMERA_DISTANCE / (CAMERA_DISTANCE + 36)
  const tentacleSpacing = appearance.tentacleWidth * appearance.tentacleSpread
  const tentacleSpecs = [
    { x: -tentacleSpacing, y: appearance.bodyHeight / 2 - 6, height: appearance.tentacleLength * 0.98, index: 0 },
    { x: 0, y: appearance.bodyHeight / 2 - 2, height: appearance.tentacleLength * 1.02, index: 1 },
    { x: tentacleSpacing, y: appearance.bodyHeight / 2 - 6, height: appearance.tentacleLength * 0.98, index: 2 },
  ]
  const tentacles = tentacleSpecs.map(spec => {
    const offset = pose.tentacles.offsets[spec.index]
    const center = [
      (spec.x + offset * 42) * rearProjection,
      (spec.y + Math.abs(offset) * 4) * rearProjection,
    ]
    return smoothClosedPath(
      ellipseOutline2D(
        appearance.tentacleWidth * rearProjection,
        spec.height * rearProjection,
        center,
        offset * 0.52,
      ).map(point => modifyPoint(riggedPoint(point, appearance, pose))),
    )
  })
  const body = smoothClosedPath(
    capsuleOutline2D(appearance.bodyWidth, appearance.bodyHeight).map(point =>
      modifyPoint(riggedPoint(point, appearance, pose)),
    ),
  )
  const eyes = [
    riggedEyeScene(appearance, pose, 'left', modifyPoint),
    riggedEyeScene(appearance, pose, 'right', modifyPoint),
  ]
  return {
    viewBox: `0 0 ${VIEWBOX.width} ${VIEWBOX.height}`,
    colors: {
      background: appearance.stageColor,
      body: appearance.bodyColor,
      eye: appearance.eyeColor,
    },
    bodyTransform: '',
    body,
    highlight: '',
    highlightOpacity: 0,
    tentacles,
    eyes,
    shadow: {
      cx: n(VIEWBOX.width / 2 + pose.body.yaw * 0.08),
      cy: 475,
      rx: n((appearance.bodyWidth / 2) * CHARACTER_SCALE * 0.78),
      ry: 17,
    },
  }
}

const buildProjected3DScene = (appearance, pose) => {
  const bodyDepth = appearance.bodyWidth * (150 / 220)
  const tentacleSpacing = appearance.tentacleWidth * appearance.tentacleSpread
  const tentacleDepth = appearance.tentacleWidth * 1.25
  const tentacleSpecs = [
    { x: -tentacleSpacing, y: appearance.bodyHeight / 2 - 6, height: appearance.tentacleLength * 0.98, index: 0 },
    { x: 0, y: appearance.bodyHeight / 2 - 2, height: appearance.tentacleLength * 1.02, index: 1 },
    { x: tentacleSpacing, y: appearance.bodyHeight / 2 - 6, height: appearance.tentacleLength * 0.98, index: 2 },
  ]
  const tentacles = tentacleSpecs
    .map(spec => {
      const center = [
        spec.x + pose.tentacles.offsets[spec.index] * 42,
        spec.y + Math.abs(pose.tentacles.offsets[spec.index]) * 4,
        -36,
      ]
      const path = projectedSolidPath({
        radii: [appearance.tentacleWidth / 2, spec.height / 2, tentacleDepth / 2],
        center,
      }, pose)
      const squashedCenter = [center[0], center[1] * (1 - pose.body.squash), center[2]]
      return { path, depth: rotate(squashedCenter, pose)[2], index: spec.index }
    })
    .sort((first, second) => first.depth - second.depth || Math.abs(second.index - 1) - Math.abs(first.index - 1))
    .map(item => item.path)

  const body = projectedSolidPath({
    radii: [appearance.bodyWidth / 2, appearance.bodyWidth / 2, bodyDepth / 2],
    straightHalf: Math.max(0, (appearance.bodyHeight - appearance.bodyWidth) / 2),
  }, pose)
  const eyes = [eyeScene(appearance, pose, 'left'), eyeScene(appearance, pose, 'right')]
  const bodyCenter = project([0, 0, 0], pose)
  return {
    viewBox: `0 0 ${VIEWBOX.width} ${VIEWBOX.height}`,
    colors: {
      background: appearance.stageColor,
      body: appearance.bodyColor,
      eye: appearance.eyeColor,
    },
    bodyTransform: '',
    body,
    highlight: '',
    highlightOpacity: 0,
    tentacles,
    eyes,
    shadow: {
      cx: n(bodyCenter.x * 0.18 + (VIEWBOX.width / 2) * 0.82),
      cy: 475,
      rx: n((appearance.bodyWidth / 2) * CHARACTER_SCALE * 0.78),
      ry: 17,
    },
  }
}

export const buildMascotScene = (appearance, pose, modifyPoint = point => point) =>
  appearance.skin === 'sketch' && appearance.renderMode === 'rigged-2d'
    ? buildSketchScene(appearance, pose, point => modifyPoint(riggedPoint(point, appearance, pose)))
    : appearance.renderMode === 'rigged-2d'
    ? buildRigged2DScene(appearance, pose, modifyPoint)
    : buildProjected3DScene(appearance, pose)

const element = (document, name, attributes = {}) => {
  const node = document.createElementNS(SVG_NS, name)
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value)
  return node
}

const setAttributes = (node, attributes) => {
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value))
}

export const createMascotSvg = (document, appearance, initialPose) => {
  if (appearance.skin === 'sketch' && appearance.renderMode === 'rigged-2d') {
    return createSketchSvg(document, appearance, initialPose, buildMascotScene)
  }
  const scene = buildMascotScene(appearance, initialPose)
  rendererCount += 1
  const shadowId = `squidly-shadow-blur-${rendererCount}`
  const svg = element(document, 'svg', {
    viewBox: scene.viewBox,
    role: 'img',
    'aria-label': 'Animated Squidly mascot',
    xmlns: SVG_NS,
  })
  svg.classList.add('squidly-mascot')
  const defs = element(document, 'defs')
  const shadowFilter = element(document, 'filter', {
    id: shadowId,
    x: '-30%',
    y: '-180%',
    width: '160%',
    height: '460%',
  })
  shadowFilter.append(element(document, 'feGaussianBlur', { stdDeviation: '13' }))
  defs.append(shadowFilter)
  const shadow = element(document, 'ellipse', {
    ...scene.shadow,
    fill: '#000000',
    opacity: '0.24',
    filter: `url(#${shadowId})`,
  })
  const bodyGroup = element(document, 'g')
  const tentacleNodes = scene.tentacles.map(path =>
    element(document, 'path', { d: path, fill: scene.colors.body, class: 'mascot-skin' }),
  )
  const body = element(document, 'path', { d: scene.body, fill: scene.colors.body, class: 'mascot-skin' })
  const eyeNodes = scene.eyes.map(eye =>
    element(document, 'path', { d: eye.path, fill: scene.colors.eye }),
  )
  bodyGroup.append(...tentacleNodes, body, ...eyeNodes)
  svg.append(defs, shadow, bodyGroup)

  const update = (nextAppearance, nextPose, modifyPoint) => {
    const next = buildMascotScene(nextAppearance, nextPose, modifyPoint)
    setAttributes(shadow, next.shadow)
    tentacleNodes.forEach((node, index) => {
      node.setAttribute('d', next.tentacles[index])
      node.setAttribute('fill', next.colors.body)
    })
    body.setAttribute('d', next.body)
    body.setAttribute('fill', next.colors.body)
    eyeNodes.forEach((node, index) => {
      node.setAttribute('d', next.eyes[index].path)
      node.setAttribute('fill', next.colors.eye)
    })
  }
  return {
    svg,
    nodes: { shadow, bodyGroup, tentacles: tentacleNodes, body, eyes: eyeNodes },
    update,
  }
}
