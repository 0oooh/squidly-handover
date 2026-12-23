import { createDefinition, applyExpressionMotion } from 'open-mascot'
import { answerFor } from './game.js'

const studioAngry = createDefinition().expressions.angry

export const pokeLines = [
  'Hey! No poking!',
  'Oi! Hands off the tentacles!',
  'Hmph! I’m a squid, not a button!',
  'I’m trying to get home, you know!',
]

// Game-only poses: leave the mascot editor’s definition and cursor layer intact.
export const addPokeAnimation = definition => {
  const angry = structuredClone(definition.expressions.neutral.pose)
  angry.body = { ...studioAngry.pose.blob }
  angry.gaze = { ...studioAngry.pose.gaze }
  for (const side of ['left', 'right']) {
    const { scaleX, scaleY, ...eye } = studioAngry.pose.eyes[side]
    angry.eyes[side] = { ...eye, width: scaleX, height: scaleY }
  }
  definition.expressions['game-angry'] = { label: 'Poked', pose: angry }
  const steps = [{ expression: 'game-angry', holdMs: 3600, transitionMs: 0, easing: 'gentle' }]
  definition.animations['game-poked'] = { label: 'Poked', playback: 'once', ambient: 0.15, blink: 'normal', steps }
}

// Use the Studio engine itself, translating only its blob field to our tentacled body rig.
export const applyPokeMotion = (pose, elapsedMs, reducedMotion = false) => {
  if (reducedMotion) return pose
  const { body, ...rest } = pose
  const { blob, ...result } = applyExpressionMotion({ ...rest, blob: body }, studioAngry.motion, elapsedMs, Math.min(1, Math.max(0, elapsedMs) / 460))
  return { ...result, body: blob }
}

export const retryLine = (challenge, message, attempts = 1) => {
  if (message.some(id => !id) || message.length !== challenge.target.length) return null
  const answer = answerFor(challenge, message)
  if (message.every((id, index) => id === answer[index])) return null
  if (challenge.target.every(id => message.includes(id))) {
    return challenge.retry?.order ?? 'I recognise those cards! Let’s try a different order.'
  }
  const feedback = challenge.retry
  if (!feedback) return `Let’s try another message. ${challenge.hint}`
  if (attempts > 1) return feedback.hint
  const distraction = message.find(id => !challenge.target.includes(id) && feedback.cards?.[id])
  return feedback.cards?.[distraction] ?? feedback.cue ?? feedback.hint
}
