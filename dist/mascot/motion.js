const clamp = (value, minimum = 0, maximum = 1) =>
  Math.min(maximum, Math.max(minimum, value))

const easing = {
  gentle: value => {
    const t = clamp(value)
    return t * t * t * (t * (t * 6 - 15) + 10)
  },
  quick: value => 1 - (1 - clamp(value)) ** 4,
  spring: value => {
    const t = clamp(value)
    const settled = 1 - (1 - t) ** 4
    return clamp(settled + Math.sin(t * Math.PI * 2.45) * (1 - t) ** 3 * 0.13)
  },
}

const mapNumbers = (from, to, amount) => {
  if (typeof from === 'number' && typeof to === 'number') {
    return from + (to - from) * amount
  }
  if (Array.isArray(from) && Array.isArray(to)) {
    return from.map((value, index) => mapNumbers(value, to[index], amount))
  }
  if (from && to && typeof from === 'object' && typeof to === 'object') {
    return Object.fromEntries(
      Object.keys(from).map(key => [key, mapNumbers(from[key], to[key], amount)]),
    )
  }
  return amount < 1 ? from : to
}

export const interpolatePose = (from, to, amount, curve = 'gentle') =>
  mapNumbers(from, to, (easing[curve] ?? easing.gentle)(amount))

const sequenceDuration = animation => {
  if (animation.playback === 'loop') {
    return animation.steps.reduce((total, step) => total + step.holdMs + step.transitionMs, 0)
  }
  return animation.steps.reduce(
    (total, step, index) =>
      total + step.holdMs + (index < animation.steps.length - 1 ? step.transitionMs : 0),
    0,
  )
}

export const getAnimationDuration = animation => sequenceDuration(animation)

const locateStep = (animation, elapsedMs) => {
  const duration = sequenceDuration(animation)
  const done = animation.playback === 'once' && elapsedMs >= duration
  const local = animation.playback === 'loop' && duration > 0
    ? ((elapsedMs % duration) + duration) % duration
    : clamp(elapsedMs, 0, duration)

  let cursor = 0
  for (let index = 0; index < animation.steps.length; index += 1) {
    const step = animation.steps[index]
    const canTransition = animation.playback === 'loop' || index < animation.steps.length - 1
    const holdEnd = cursor + step.holdMs
    const transitionEnd = holdEnd + (canTransition ? step.transitionMs : 0)

    if (local <= holdEnd || !canTransition) {
      return { index, phase: 'hold', progress: 0, done, duration, local }
    }
    if (local <= transitionEnd) {
      return {
        index,
        phase: 'transition',
        progress: step.transitionMs ? (local - holdEnd) / step.transitionMs : 1,
        done,
        duration,
        local,
      }
    }
    cursor = transitionEnd
  }

  return {
    index: animation.steps.length - 1,
    phase: 'hold',
    progress: 0,
    done,
    duration,
    local,
  }
}

const poseAt = (definition, animation, elapsedMs) => {
  const location = locateStep(animation, elapsedMs)
  const step = animation.steps[location.index]
  const current = definition.expressions[step.expression].pose

  if (location.phase === 'hold') return { pose: current, ...location }

  const nextIndex = (location.index + 1) % animation.steps.length
  const next = definition.expressions[animation.steps[nextIndex].expression].pose
  return {
    pose: interpolatePose(current, next, location.progress, step.easing),
    ...location,
  }
}

const blinkIntervals = {
  calm: [6800, 5300, 7900, 6100],
  normal: [5100, 7200, 4300, 6400, 5600],
  bright: [3900, 5700, 4500, 6900],
  sleepy: [7600, 9100, 6800],
  none: [],
}

const blinkShape = progress => {
  if (progress < 0.23) return easing.quick(progress / 0.23)
  if (progress < 0.39) return 1
  return 1 - easing.gentle((progress - 0.39) / 0.61)
}

export const blinkAmountAt = (elapsedMs, profile = 'normal') => {
  const intervals = blinkIntervals[profile] ?? blinkIntervals.normal
  if (!intervals.length || elapsedMs < 0) return 0

  let cursor = 1700 + intervals[0] * 0.32
  let index = 0
  while (cursor <= elapsedMs && index < 10000) {
    const duration = profile === 'sleepy' ? 320 : index % 7 === 4 ? 250 : 205
    const within = elapsedMs - cursor
    if (within >= 0 && within <= duration) return blinkShape(within / duration)

    if (profile === 'bright' && index % 5 === 2) {
      const echoStart = cursor + duration + 118
      const echoWithin = elapsedMs - echoStart
      if (echoWithin >= 0 && echoWithin <= 170) return blinkShape(echoWithin / 170) * 0.88
    }

    cursor += intervals[index % intervals.length]
    index += 1
  }
  return 0
}

const addPerformanceLayers = (pose, elapsedMs, ambient, blink, previousPose) => {
  const next = structuredClone(pose)
  const seconds = elapsedMs / 1000
  const strength = clamp(ambient ?? 0, 0, 1)

  next.body.lift += Math.sin(seconds * 0.79 + 0.4) * 2.1 * strength
  next.body.roll += Math.sin(seconds * 0.53 + 1.1) * 0.72 * strength
  next.body.pitch += Math.sin(seconds * 0.41 + 2.3) * 0.5 * strength
  next.body.squash += Math.sin(seconds * 1.06) * 0.006 * strength
  next.gaze.x += Math.sin(seconds * 0.29 + 0.7) * 0.42 * strength
  next.gaze.y += Math.sin(seconds * 0.23 + 2.7) * 0.3 * strength

  const blinkAmount = blinkAmountAt(elapsedMs, blink)
  const leftDelay = blink === 'bright' ? 0.04 : 0
  next.eyes.left.height *= Math.max(0.055, 1 - blinkAmount * (0.95 - leftDelay))
  next.eyes.right.height *= Math.max(0.055, 1 - blinkAmount * 0.96)
  next.eyes.left.y += blinkAmount * 1.25
  next.eyes.right.y += blinkAmount * 1.05

  const prior = previousPose ?? pose
  const rotationalVelocity =
    (pose.body.roll - prior.body.roll) * 0.018 + (pose.body.yaw - prior.body.yaw) * 0.008
  const verticalVelocity = (pose.body.lift - prior.body.lift) * 0.013
  const phases = [0.2, 2.35, 4.1]
  next.tentacles.offsets = next.tentacles.offsets.map((offset, index) =>
    offset
      - rotationalVelocity * [0.82, 0.36, -0.72][index]
      - verticalVelocity
      + Math.sin(seconds * (0.82 + index * 0.055) + phases[index]) * 0.018 * strength,
  )

  return next
}

export const sampleAnimation = (definition, animationKey, elapsedMs, options = {}) => {
  const animation = definition.animations[animationKey]
  if (!animation) throw new Error(`Unknown animation: ${animationKey}`)

  const current = poseAt(definition, animation, Math.max(0, elapsedMs))
  if (options.reducedMotion) return { ...current, pose: structuredClone(current.pose), blink: 0 }

  const previous = poseAt(definition, animation, Math.max(0, elapsedMs - 92))
  const blink = blinkAmountAt(elapsedMs, animation.blink)
  return {
    ...current,
    pose: addPerformanceLayers(
      current.pose,
      elapsedMs,
      animation.ambient,
      animation.blink,
      previous.pose,
    ),
    blink,
  }
}

const now = () => globalThis.performance?.now?.() ?? Date.now()

export class MotionController {
  constructor(definition, animationKey = 'idle', options = {}) {
    if (!definition.animations[animationKey]) throw new Error(`Unknown animation: ${animationKey}`)
    this.definition = definition
    this.animationKey = animationKey
    this.reducedMotion = Boolean(options.reducedMotion)
    this.playing = options.autoplay !== false
    this.startedAt = now()
    this.elapsedBeforeStart = 0
    this.bridge = null
    this.staticPose = null
  }

  sample(timestamp = now()) {
    const elapsedMs = this.playing
      ? this.elapsedBeforeStart + timestamp - this.startedAt
      : this.elapsedBeforeStart
    let sampled

    if (this.staticPose) {
      sampled = {
        pose: structuredClone(this.staticPose),
        index: 0,
        phase: 'hold',
        progress: 0,
        done: true,
        duration: 0,
        local: 0,
        blink: 0,
      }
    } else {
      sampled = sampleAnimation(this.definition, this.animationKey, elapsedMs, {
        reducedMotion: this.reducedMotion,
      })
    }

    if (this.bridge) {
      const progress = (timestamp - this.bridge.startedAt) / this.bridge.durationMs
      if (progress < 1) {
        sampled.pose = interpolatePose(this.bridge.from, sampled.pose, progress, 'gentle')
      } else {
        this.bridge = null
      }
    }

    return { ...sampled, elapsedMs, animationKey: this.animationKey, playing: this.playing }
  }

  play(animationKey, timestamp = now()) {
    if (!this.definition.animations[animationKey]) throw new Error(`Unknown animation: ${animationKey}`)
    const from = this.sample(timestamp).pose
    this.animationKey = animationKey
    this.elapsedBeforeStart = 0
    this.startedAt = timestamp
    this.playing = true
    this.staticPose = null
    this.bridge = { from, startedAt: timestamp, durationMs: this.reducedMotion ? 0 : 540 }
  }

  setExpression(expressionKey, timestamp = now()) {
    const expression = this.definition.expressions[expressionKey]
    if (!expression) throw new Error(`Unknown expression: ${expressionKey}`)
    const from = this.sample(timestamp).pose
    this.staticPose = structuredClone(expression.pose)
    this.elapsedBeforeStart = 0
    this.startedAt = timestamp
    this.playing = false
    this.bridge = { from, startedAt: timestamp, durationMs: this.reducedMotion ? 0 : 460 }
  }

  pause(timestamp = now()) {
    if (!this.playing) return
    this.elapsedBeforeStart += timestamp - this.startedAt
    this.playing = false
  }

  resume(timestamp = now()) {
    if (this.playing || this.staticPose) return
    this.startedAt = timestamp
    this.playing = true
  }

  setDefinition(definition, timestamp = now()) {
    const from = this.sample(timestamp).pose
    this.definition = definition
    if (!definition.animations[this.animationKey]) this.animationKey = Object.keys(definition.animations)[0]
    this.staticPose = null
    this.elapsedBeforeStart = 0
    this.startedAt = timestamp
    this.bridge = { from, startedAt: timestamp, durationMs: this.reducedMotion ? 0 : 420 }
  }

  getState(timestamp = now()) {
    const sampled = this.sample(timestamp)
    return {
      animationKey: this.animationKey,
      playing: this.playing,
      elapsedMs: sampled.elapsedMs,
      stepIndex: sampled.index,
      phase: sampled.phase,
      done: sampled.done,
    }
  }
}

