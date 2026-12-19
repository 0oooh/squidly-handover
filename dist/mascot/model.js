export const MASCOT_SCHEMA = 'squidly/mascot-definition'
export const MASCOT_SCHEMA_VERSION = 1
export const STORAGE_KEY = 'squidly-mascot-lab-v3'

const hexColor = /^#[0-9a-f]{6}$/i
const keyPattern = /^[a-z][a-z0-9-]{0,47}$/

const eye = (width = 1, height = 1, x = 0, y = 0, rotation = 0) => ({
  width,
  height,
  x,
  y,
  rotation,
})

const pose = ({
  pitch = 0,
  yaw = 0,
  roll = 0,
  squash = 0,
  lift = 0,
  gazeX = 0,
  gazeY = 0,
  left = eye(),
  right = eye(),
  tentacles = [0, 0, 0],
  spread = 0,
} = {}) => ({
  body: { pitch, yaw, roll, squash, lift },
  gaze: { x: gazeX, y: gazeY },
  eyes: { left, right },
  tentacles: { offsets: tentacles, spread },
})

const DEFAULT_DEFINITION = {
  schema: MASCOT_SCHEMA,
  schemaVersion: MASCOT_SCHEMA_VERSION,
  name: 'Squidly',
  appearance: {
    renderMode: 'projected-3d',
    bodyColor: '#d7b2ec',
    bodyShade: '#d7b2ec',
    eyeColor: '#32103d',
    stageColor: '#10151d',
    bodyWidth: 220,
    bodyHeight: 270,
    dome: 1,
    tentacleLength: 104,
    tentacleWidth: 88,
    tentacleSpread: 0.818,
    eyeWidth: 20,
    eyeHeight: 50,
    eyeSpacing: 35,
    highlight: 0,
  },
  expressions: {
    neutral: {
      label: 'Neutral',
      pose: pose(),
    },
    attentive: {
      label: 'Attentive',
      pose: pose({
        pitch: -3,
        yaw: 10,
        roll: 4,
        gazeX: 3,
        left: eye(0.95, 1.13),
        right: eye(0.95, 1.13),
        tentacles: [-0.04, 0.02, 0.05],
      }),
    },
    curious: {
      label: 'Curious',
      pose: pose({
        pitch: -7,
        yaw: -14,
        roll: -7,
        gazeX: -4,
        gazeY: -2,
        left: eye(0.92, 1.06, 0, 0, 17),
        right: eye(0.82, 0.88, 0, 1, -13),
        tentacles: [0.08, -0.02, -0.06],
      }),
    },
    'glance-up': {
      label: 'Glance up',
      pose: pose({
        pitch: 6,
        yaw: 20,
        roll: -10,
        gazeX: 5,
        gazeY: -10,
        left: eye(1.02, 0.88),
        right: eye(1.02, 0.88),
        tentacles: [-0.05, 0.04, 0.08],
      }),
    },
    gentle: {
      label: 'Gentle',
      pose: pose({
        pitch: -10,
        yaw: -6,
        roll: -5,
        gazeY: 5,
        left: eye(1.08, 0.82),
        right: eye(1.08, 0.82),
        tentacles: [0.02, 0.04, 0.02],
      }),
    },
    skeptical: {
      label: 'Skeptical',
      pose: pose({
        pitch: -7,
        yaw: 12,
        roll: -6,
        gazeX: 4,
        left: eye(1.1, 0.34, 0, -1, -4),
        right: eye(0.9, 1.08, 0, 1, 3),
        tentacles: [-0.02, -0.06, 0.03],
      }),
    },
    joyful: {
      label: 'Joyful',
      pose: pose({
        pitch: -4,
        yaw: -11,
        roll: 8,
        squash: 0.05,
        lift: -5,
        left: eye(1.32, 1.4, 0, -2, -5),
        right: eye(1.32, 1.4, 0, -2, 5),
        tentacles: [-0.12, -0.18, -0.1],
        spread: 0.08,
      }),
    },
    playful: {
      label: 'Playful',
      pose: pose({
        pitch: 2,
        yaw: 15,
        roll: -12,
        lift: -3,
        gazeX: 3,
        left: eye(0.85, 0.86, 0, 0, 22),
        right: eye(0.85, 0.86, 0, 0, -18),
        tentacles: [0.12, -0.12, 0.04],
        spread: 0.12,
      }),
    },
    surprised: {
      label: 'Surprised',
      pose: pose({
        pitch: -3,
        yaw: -8,
        roll: -5,
        squash: -0.03,
        lift: -4,
        left: eye(1.55, 0.72),
        right: eye(1.55, 0.72),
        tentacles: [0.1, 0.08, 0.11],
        spread: 0.16,
      }),
    },
    shy: {
      label: 'Shy',
      pose: pose({
        pitch: -12,
        yaw: 7,
        roll: 5,
        gazeX: -2,
        gazeY: 10,
        left: eye(0.92, 0.66),
        right: eye(0.92, 0.66),
        tentacles: [0.08, 0.1, 0.07],
        spread: -0.08,
      }),
    },
    sad: {
      label: 'Sad',
      pose: pose({
        pitch: -13,
        yaw: -5,
        roll: -4,
        squash: 0.02,
        gazeY: 8,
        left: eye(1.12, 0.48, 0, 2, -8),
        right: eye(1.12, 0.48, 0, 2, 8),
        tentacles: [0.14, 0.17, 0.13],
        spread: -0.05,
      }),
    },
    sleepy: {
      label: 'Sleepy',
      pose: pose({
        pitch: 5,
        yaw: 3,
        roll: 5,
        squash: 0.03,
        gazeY: 4,
        left: eye(1.25, 0.18),
        right: eye(1.25, 0.18),
        tentacles: [0.08, 0.12, 0.09],
      }),
    },
    proud: {
      label: 'Proud',
      pose: pose({
        pitch: 8,
        yaw: 17,
        roll: -6,
        lift: -2,
        gazeX: 5,
        gazeY: -5,
        left: eye(0.94, 0.82),
        right: eye(0.94, 0.82),
        tentacles: [-0.04, -0.08, -0.02],
        spread: 0.04,
      }),
    },
  },
  animations: {
    idle: {
      label: 'Idle',
      playback: 'loop',
      ambient: 0.42,
      blink: 'normal',
      steps: [
        { expression: 'neutral', holdMs: 4400, transitionMs: 640, easing: 'gentle' },
        { expression: 'curious', holdMs: 3200, transitionMs: 760, easing: 'gentle' },
        { expression: 'neutral', holdMs: 5100, transitionMs: 720, easing: 'gentle' },
      ],
    },
    listening: {
      label: 'Listening',
      playback: 'loop',
      ambient: 0.28,
      blink: 'calm',
      steps: [
        { expression: 'attentive', holdMs: 2600, transitionMs: 560, easing: 'gentle' },
        { expression: 'gentle', holdMs: 2200, transitionMs: 680, easing: 'gentle' },
        { expression: 'attentive', holdMs: 3100, transitionMs: 610, easing: 'gentle' },
      ],
    },
    thinking: {
      label: 'Thinking',
      playback: 'loop',
      ambient: 0.34,
      blink: 'normal',
      steps: [
        { expression: 'curious', holdMs: 1750, transitionMs: 690, easing: 'gentle' },
        { expression: 'skeptical', holdMs: 2100, transitionMs: 610, easing: 'gentle' },
        { expression: 'glance-up', holdMs: 2500, transitionMs: 780, easing: 'gentle' },
        { expression: 'curious', holdMs: 1850, transitionMs: 640, easing: 'gentle' },
      ],
    },
    happy: {
      label: 'Happy',
      playback: 'loop',
      ambient: 0.48,
      blink: 'bright',
      steps: [
        { expression: 'gentle', holdMs: 1300, transitionMs: 520, easing: 'spring' },
        { expression: 'joyful', holdMs: 2100, transitionMs: 620, easing: 'spring' },
        { expression: 'playful', holdMs: 1700, transitionMs: 570, easing: 'gentle' },
      ],
    },
    curious: {
      label: 'Curious',
      playback: 'loop',
      ambient: 0.38,
      blink: 'normal',
      steps: [
        { expression: 'curious', holdMs: 2300, transitionMs: 650, easing: 'gentle' },
        { expression: 'glance-up', holdMs: 2700, transitionMs: 710, easing: 'gentle' },
        { expression: 'attentive', holdMs: 1900, transitionMs: 580, easing: 'gentle' },
      ],
    },
    surprised: {
      label: 'Surprised',
      playback: 'once',
      ambient: 0.22,
      blink: 'bright',
      steps: [
        { expression: 'neutral', holdMs: 180, transitionMs: 120, easing: 'quick' },
        { expression: 'surprised', holdMs: 1450, transitionMs: 360, easing: 'spring' },
        { expression: 'curious', holdMs: 900, transitionMs: 820, easing: 'gentle' },
      ],
    },
    shy: {
      label: 'Shy',
      playback: 'loop',
      ambient: 0.2,
      blink: 'calm',
      steps: [
        { expression: 'gentle', holdMs: 2400, transitionMs: 720, easing: 'gentle' },
        { expression: 'shy', holdMs: 3300, transitionMs: 810, easing: 'gentle' },
      ],
    },
    sad: {
      label: 'Sad',
      playback: 'loop',
      ambient: 0.16,
      blink: 'sleepy',
      steps: [
        { expression: 'sad', holdMs: 3900, transitionMs: 920, easing: 'gentle' },
        { expression: 'sleepy', holdMs: 2800, transitionMs: 980, easing: 'gentle' },
        { expression: 'gentle', holdMs: 3500, transitionMs: 880, easing: 'gentle' },
      ],
    },
    proud: {
      label: 'Proud',
      playback: 'loop',
      ambient: 0.32,
      blink: 'normal',
      steps: [
        { expression: 'attentive', holdMs: 1600, transitionMs: 560, easing: 'gentle' },
        { expression: 'proud', holdMs: 2900, transitionMs: 680, easing: 'spring' },
        { expression: 'gentle', holdMs: 1800, transitionMs: 760, easing: 'gentle' },
      ],
    },
    celebrate: {
      label: 'Celebrate',
      playback: 'once',
      ambient: 0.54,
      blink: 'bright',
      steps: [
        { expression: 'shy', holdMs: 240, transitionMs: 180, easing: 'quick' },
        { expression: 'joyful', holdMs: 1050, transitionMs: 390, easing: 'spring' },
        { expression: 'playful', holdMs: 950, transitionMs: 430, easing: 'spring' },
        { expression: 'proud', holdMs: 1500, transitionMs: 760, easing: 'gentle' },
      ],
    },
    sleeping: {
      label: 'Sleeping',
      playback: 'loop',
      ambient: 0.1,
      blink: 'sleepy',
      steps: [
        { expression: 'sleepy', holdMs: 4700, transitionMs: 1100, easing: 'gentle' },
        { expression: 'sad', holdMs: 2100, transitionMs: 1250, easing: 'gentle' },
      ],
    },
  },
}

export const clone = value => structuredClone(value)

export const createDefaultDefinition = () => clone(DEFAULT_DEFINITION)

const isFiniteNumber = value => typeof value === 'number' && Number.isFinite(value)

const validatePose = (value, path, errors) => {
  if (!value || typeof value !== 'object') {
    errors.push(`${path} must be an object`)
    return
  }
  const numbers = [
    value.body?.pitch,
    value.body?.yaw,
    value.body?.roll,
    value.body?.squash,
    value.body?.lift,
    value.gaze?.x,
    value.gaze?.y,
    value.eyes?.left?.width,
    value.eyes?.left?.height,
    value.eyes?.left?.x,
    value.eyes?.left?.y,
    value.eyes?.left?.rotation,
    value.eyes?.right?.width,
    value.eyes?.right?.height,
    value.eyes?.right?.x,
    value.eyes?.right?.y,
    value.eyes?.right?.rotation,
    value.tentacles?.spread,
    ...(value.tentacles?.offsets ?? []),
  ]
  if (numbers.length !== 21 || numbers.some(number => !isFiniteNumber(number))) {
    errors.push(`${path} contains an invalid numeric pose field`)
  }
  if (!Array.isArray(value.tentacles?.offsets) || value.tentacles.offsets.length !== 3) {
    errors.push(`${path}.tentacles.offsets must contain three values`)
  }
}

export const validateDefinition = value => {
  const errors = []
  if (!value || typeof value !== 'object') return { ok: false, errors: ['Definition is missing'] }
  if (value.schema !== MASCOT_SCHEMA) errors.push(`schema must be '${MASCOT_SCHEMA}'`)
  if (value.schemaVersion !== MASCOT_SCHEMA_VERSION) {
    errors.push(`schemaVersion must be ${MASCOT_SCHEMA_VERSION}`)
  }
  if (typeof value.name !== 'string' || !value.name.trim()) errors.push('name is required')

  const appearance = value.appearance
  if (!appearance || typeof appearance !== 'object') {
    errors.push('appearance is required')
  } else {
    if (!['projected-3d', 'rigged-2d'].includes(appearance.renderMode)) {
      errors.push('appearance.renderMode is invalid')
    }
    if (appearance.skin !== undefined && !['classic', 'sketch'].includes(appearance.skin)) {
      errors.push('appearance.skin is invalid')
    }
    if (appearance.tentacleTips !== undefined && !['round', 'pointed', 'tapered'].includes(appearance.tentacleTips)) {
      errors.push('appearance.tentacleTips is invalid')
    }
    for (const field of ['bodyColor', 'bodyShade', 'eyeColor', 'stageColor']) {
      if (!hexColor.test(appearance[field] ?? '')) errors.push(`appearance.${field} is invalid`)
    }
    for (const field of [
      'bodyWidth',
      'bodyHeight',
      'dome',
      'tentacleLength',
      'tentacleWidth',
      'tentacleSpread',
      'eyeWidth',
      'eyeHeight',
      'eyeSpacing',
      'highlight',
    ]) {
      if (!isFiniteNumber(appearance[field])) errors.push(`appearance.${field} must be finite`)
    }
  }

  if (!value.expressions || typeof value.expressions !== 'object') {
    errors.push('expressions are required')
  } else {
    for (const [key, expression] of Object.entries(value.expressions)) {
      if (!keyPattern.test(key)) errors.push(`expression key '${key}' is invalid`)
      if (typeof expression?.label !== 'string' || !expression.label.trim()) {
        errors.push(`expressions.${key}.label is required`)
      }
      validatePose(expression?.pose, `expressions.${key}.pose`, errors)
    }
    if (!value.expressions.neutral) errors.push("expressions must include 'neutral'")
  }

  if (!value.animations || typeof value.animations !== 'object') {
    errors.push('animations are required')
  } else {
    for (const [key, animation] of Object.entries(value.animations)) {
      if (!keyPattern.test(key)) errors.push(`animation key '${key}' is invalid`)
      if (!['loop', 'once'].includes(animation?.playback)) {
        errors.push(`animations.${key}.playback is invalid`)
      }
      if (!Array.isArray(animation?.steps) || animation.steps.length === 0) {
        errors.push(`animations.${key}.steps must not be empty`)
        continue
      }
      for (const [index, step] of animation.steps.entries()) {
        if (!value.expressions?.[step.expression]) {
          errors.push(`animations.${key}.steps.${index} references an unknown expression`)
        }
        if (!isFiniteNumber(step.holdMs) || step.holdMs < 0) {
          errors.push(`animations.${key}.steps.${index}.holdMs is invalid`)
        }
        if (!isFiniteNumber(step.transitionMs) || step.transitionMs < 0) {
          errors.push(`animations.${key}.steps.${index}.transitionMs is invalid`)
        }
        if (!['gentle', 'spring', 'quick'].includes(step.easing)) {
          errors.push(`animations.${key}.steps.${index}.easing is invalid`)
        }
      }
    }
  }

  return errors.length ? { ok: false, errors } : { ok: true, value }
}

export const loadDefinition = (storage = globalThis.localStorage) => {
  const saved = storage?.getItem?.(STORAGE_KEY)
  if (!saved) return createDefaultDefinition()
  try {
    const parsed = JSON.parse(saved)
    return validateDefinition(parsed).ok ? parsed : createDefaultDefinition()
  } catch {
    return createDefaultDefinition()
  }
}

export const persistDefinition = (definition, storage = globalThis.localStorage) => {
  const result = validateDefinition(definition)
  if (!result.ok) return result
  storage?.setItem?.(STORAGE_KEY, JSON.stringify(definition))
  return { ok: true, value: definition }
}

export const createExpressionKey = (definition, label = 'New expression') => {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'expression'
  let key = base
  let suffix = 2
  while (definition.expressions[key]) key = `${base}-${suffix++}`
  return key
}
