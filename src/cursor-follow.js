// Eye-leading/body-following response from our Open Mascot Studio web runtime
// (packages/open-mascot/src/web.js), adapted from blob to the Squidly body rig.
const clamp = value => Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0

export const createLookController = () => {
  let target = { x: 0, y: 0 }
  const eyes = { x: 0, y: 0 }
  const body = { x: 0, y: 0 }
  let active = false, eyeWeight = 0, bodyWeight = 0
  let lastFrame = null
  return {
    setTarget(point) { active = true; target = { x: clamp(point.x), y: clamp(point.y) } },
    clear() { active = false; target = { x: 0, y: 0 } },
    sample(pose, timestamp, reducedMotion = false) {
      const delta = lastFrame === null ? 16 : Math.max(0, Math.min(64, timestamp - lastFrame))
      lastFrame = timestamp
      const eyeAmount = 1 - Math.exp(-delta / 72)
      const bodyAmount = 1 - Math.exp(-delta / 190)
      eyeWeight = reducedMotion ? Number(active) : eyeWeight + (Number(active) - eyeWeight) * eyeAmount
      bodyWeight = reducedMotion ? 0 : bodyWeight + (Number(active) - bodyWeight) * bodyAmount
      if (!active && eyeWeight < .001) eyeWeight = 0
      if (!active && bodyWeight < .001) bodyWeight = 0
      for (const axis of ['x', 'y']) {
        eyes[axis] = reducedMotion ? target[axis] : eyes[axis] + (target[axis] - eyes[axis]) * eyeAmount
        body[axis] = reducedMotion ? 0 : body[axis] + (target[axis] - body[axis]) * bodyAmount
        if (target[axis] === 0 && Math.abs(eyes[axis]) < 0.001) eyes[axis] = 0
        if (target[axis] === 0 && Math.abs(body[axis]) < 0.001) body[axis] = 0
      }
      return {
        ...pose,
        // Give a live pointer ownership of the gaze instead of adding an idle
        // look-away on top of it. Blend back to authored motion on pointer exit.
        gaze: { ...pose.gaze, x: pose.gaze.x * (1 - eyeWeight) + eyes.x * 12, y: pose.gaze.y * (1 - eyeWeight) + eyes.y * 9 },
        body: {
          ...pose.body,
          yaw: pose.body.yaw * (1 - bodyWeight) + body.x * 15,
          pitch: pose.body.pitch * (1 - bodyWeight) - body.y * 10,
          roll: pose.body.roll + body.x * body.y * 2.2,
        },
      }
    },
  }
}

export const attachCursorFollow = (mascot, game, host, modifyPose = pose => pose) => {
  const doc = game.ownerDocument
  const win = doc.defaultView
  const reducedMotion = win.matchMedia('(prefers-reduced-motion: reduce)')
  const look = createLookController()
  let pointer = null
  const clear = () => { pointer = null; look.clear() }

  doc.addEventListener('pointermove', event => {
    // A real mouse/hovering pen is sufficient, even if any-hover reports false.
    if ((event.pointerType !== 'mouse' && event.pointerType !== 'pen') || event.buttons) {
      clear()
      return
    }
    pointer = { x: event.clientX, y: event.clientY }
  }, { passive: true })
  // A mouse click is not a pointer exit. Preserve eye contact while selecting
  // words; actual dragging/touch still yields to the jelly and action motions.
  doc.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') clear()
  }, { passive: true })
  doc.addEventListener('pointercancel', clear, { passive: true })
  doc.addEventListener('dragstart', clear)
  doc.addEventListener('dragend', clear)
  doc.documentElement.addEventListener('pointerleave', clear)
  doc.addEventListener('visibilitychange', clear)
  win.addEventListener('blur', clear)

  mascot.setPoseModifier((pose, timestamp) => {
    // Dialogue waits are interactive too; only automatic actions/transitions take priority.
    const available = ['play', 'cutscene', 'complete'].includes(game.dataset.phase)
      && game.dataset.reaction !== 'poke' && !game.dataset.jelly
      && !doc.hidden && !doc.querySelector('#game-menu-panel:not([hidden])')
    if (pointer && available) {
      // Do not feed the host's own ambient bob/rotation back into its aim.
      const rect = (host.parentElement ?? host).getBoundingClientRect()
      look.setTarget({
        x: (pointer.x - rect.left - rect.width * 0.5) / Math.max(240, win.innerWidth * 0.35),
        y: (pointer.y - rect.top - rect.height * 0.4) / Math.max(180, win.innerHeight * 0.3),
      })
    } else look.clear()
    // Reduced motion keeps direct eye contact, without head motion or easing.
    return modifyPose(look.sample(pose, timestamp, reducedMotion.matches), timestamp, reducedMotion.matches)
  })
}
