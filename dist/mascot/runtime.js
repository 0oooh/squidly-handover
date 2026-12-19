import { validateDefinition } from './model.js'
import { MotionController } from './motion.js'
import { createMascotSvg } from './renderer.js'

const resolveTarget = target => {
  if (typeof target === 'string') return globalThis.document?.querySelector(target)
  return target
}

const svgText = svg => {
  const clone = svg.cloneNode(true)
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  return new XMLSerializer().serializeToString(clone)
}

export const createMascot = (target, options = {}) => {
  const host = resolveTarget(target)
  if (!host) throw new Error('Mascot target was not found')

  const validation = validateDefinition(options.definition)
  if (!validation.ok) throw new Error(validation.errors.join('\n'))

  let definition = options.definition
  const animation = options.animation ?? Object.keys(definition.animations)[0]
  const prefersReducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const reducedMotion = options.reducedMotion ?? prefersReducedMotion ?? false
  const controller = new MotionController(definition, animation, {
    autoplay: options.autoplay,
    reducedMotion,
  })
  const firstFrame = controller.sample()
  let renderer = createMascotSvg(host.ownerDocument, definition.appearance, firstFrame.pose)
  host.replaceChildren(renderer.svg)

  let frameId = 0
  let destroyed = false
  let lastCompletedAnimation = null
  let poseModifier = null
  let pointModifier
  const listeners = new Set()

  const notify = state => listeners.forEach(listener => listener(state))
  const repaint = rebuild => {
    const timestamp = performance.now()
    const sampled = controller.sample(timestamp)
    const displayedPose = poseModifier ? poseModifier(sampled.pose, timestamp) : sampled.pose
    if (rebuild) renderer = createMascotSvg(host.ownerDocument, definition.appearance, displayedPose)
    renderer.update(definition.appearance, displayedPose, pointModifier)
    if (rebuild) host.replaceChildren(renderer.svg)
  }
  const frame = timestamp => {
    if (destroyed) return
    const sampled = controller.sample(timestamp)
    renderer.update(definition.appearance, poseModifier ? poseModifier(sampled.pose, timestamp) : sampled.pose, pointModifier)

    const animationDefinition = definition.animations[sampled.animationKey]
    if (sampled.done && animationDefinition?.playback === 'once') {
      if (lastCompletedAnimation !== sampled.animationKey) {
        lastCompletedAnimation = sampled.animationKey
        options.onComplete?.(sampled.animationKey)
      }
      controller.pause(timestamp)
    }
    notify(controller.getState(timestamp))
    frameId = requestAnimationFrame(frame)
  }
  frameId = requestAnimationFrame(frame)

  return {
    get element() { return renderer.svg },
    // An optional display-only layer. The authored motion and definition stay intact.
    setPoseModifier(modifier) {
      poseModifier = modifier
      return this
    },
    // Optional 2D outline deformation, after posing; never changes the saved rig.
    set2DPointModifier(modifier) {
      pointModifier = modifier ?? undefined
      return this
    },
    play(animationKey) {
      lastCompletedAnimation = null
      controller.play(animationKey)
      return this
    },
    setExpression(expressionKey) {
      controller.setExpression(expressionKey)
      return this
    },
    pause() {
      controller.pause()
      return this
    },
    resume() {
      controller.resume()
      return this
    },
    setAppearance(appearance) {
      const next = { ...definition, appearance: { ...definition.appearance, ...appearance } }
      const result = validateDefinition(next)
      if (!result.ok) throw new Error(result.errors.join('\n'))
      const rebuild = definition.appearance.skin !== next.appearance.skin || definition.appearance.renderMode !== next.appearance.renderMode
      definition = next
      // The controller only reads expressions/animations, which are unchanged.
      // Do not call setDefinition here: it restarts the current animation clock.
      repaint(rebuild)
      return this
    },
    setDefinition(nextDefinition) {
      const result = validateDefinition(nextDefinition)
      if (!result.ok) throw new Error(result.errors.join('\n'))
      const rebuild = definition.appearance.skin !== nextDefinition.appearance.skin || definition.appearance.renderMode !== nextDefinition.appearance.renderMode
      definition = nextDefinition
      controller.setDefinition(nextDefinition)
      if (rebuild) repaint(true)
      return this
    },
    getState() {
      return controller.getState()
    },
    exportSvg() {
      return svgText(renderer.svg)
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    destroy() {
      destroyed = true
      cancelAnimationFrame(frameId)
      listeners.clear()
      poseModifier = null
      pointModifier = undefined
      renderer.svg.remove()
    },
  }
}
