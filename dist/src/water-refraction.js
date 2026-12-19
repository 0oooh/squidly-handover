const clamp = (n, low, high) => Math.max(low, Math.min(high, n))
export const waterStrength = (distance, elapsed) => clamp(distance / Math.max(elapsed, 8) / .65, 0, 1)

export const visibleWaterBackground = (backgrounds, styleOf) => {
  const front = backgrounds.map((element, index) => ({ element, index, css: styleOf(element) }))
    .filter(({ css }) => Number(css.opacity) > .001 && css.display !== 'none' && css.visibility !== 'hidden')
    .sort((a, b) => (parseInt(a.css.zIndex) || 0) - (parseInt(b.css.zIndex) || 0) || a.index - b.index).at(-1)
  // A fading foreground is a composite, not a single image we can resample.
  return front && Number(front.css.opacity) >= .999 ? front.element : null
}

// Only a 340px patch of the currently visible painted background is refracted.
// The source image/cover position comes from that background, never a second
// chapter-to-art lookup. Text, props and the mascot are outside this layer.
export const attachWaterRefraction = game => {
  const doc = game.ownerDocument, win = doc.defaultView
  const layer = game.querySelector('.water-refraction')
  const lens = layer.querySelector('.water-lens')
  const sample = layer.querySelector('.water-sample')
  // Resolve the SVG fragment in this document, not relative to the CSS file.
  layer.querySelector('.water-distortion').style.filter = 'url("#water-refraction-filter")'
  const displacement = game.querySelector('#water-refraction-filter feDisplacementMap')
  const backgrounds = [...game.querySelectorAll('[data-water-background]')]
  const reduce = win.matchMedia('(prefers-reduced-motion: reduce)')
  let frame = 0, previous = null, lastFrame = 0, strength = 0, target = 0, lastMove = 0
  let x = 0, y = 0
  const available = () => !doc.hidden && !reduce.matches && !['ready', 'cinematic'].includes(game.dataset.phase)
  const stop = () => {
    win.cancelAnimationFrame(frame); frame = 0; lastFrame = 0
    strength = target = 0; previous = null
    layer.style.opacity = '0'
  }
  const update = now => {
    frame = 0
    if (!available()) { stop(); return }
    const dt = Math.min((now - (lastFrame || now - 16)) / 1000, .05)
    lastFrame = now
    if (now - lastMove > 130) target = 0
    strength += (target - strength) * (1 - Math.exp(-dt * (target ? 18 : 7)))
    if (strength < .008 && target === 0) { stop(); return }
    const source = visibleWaterBackground(backgrounds, bg => win.getComputedStyle(bg))
    if (source) {
      const rect = source.getBoundingClientRect(), css = win.getComputedStyle(source)
      // Keep the sample INSIDE its source, below the door/props. This inherits
      // the exact camera transform, opacity and lighting once (not twice).
      if (layer.parentElement !== source) source.prepend(layer)
      const width = source.clientWidth, height = source.clientHeight
      const left = (x - rect.left) * width / rect.width - 170
      const top = (y - rect.top) * height / rect.height - 170
      lens.style.transform = `translate(${left}px, ${top}px)`
      Object.assign(sample.style, {
        width: `${width}px`, height: `${height}px`, left: `${-left}px`, top: `${-top}px`,
        backgroundImage: css.backgroundImage, backgroundSize: css.backgroundSize,
        backgroundPosition: css.backgroundPosition,
      })
      // Mask after displacement; keep enough opacity for slow cursor movements
      // to visibly bend the painted edges, without touching text or hit targets.
      displacement.setAttribute('scale', (strength * (32 + Math.sin(now * .007) * 6)).toFixed(2))
      layer.style.opacity = String(Math.min(1, strength * 2.5))
    } else layer.style.opacity = '0'
    frame = win.requestAnimationFrame(update)
  }
  game.addEventListener('pointermove', event => {
    if (!available() || !event.isPrimary || event.buttons || event.pointerType === 'touch'
      || event.target.closest('button, .dialogue, .message-hud, .hud-header, .game-menu-panel')) {
      target = 0; previous = null; return
    }
    const now = win.performance.now()
    x = event.clientX; y = event.clientY
    if (previous) target = waterStrength(Math.hypot(x - previous.x, y - previous.y), now - previous.time)
    previous = { x, y, time: now }; lastMove = now
    if (target && !frame) frame = win.requestAnimationFrame(update)
  }, { passive: true })
  game.addEventListener('pointerleave', () => { target = 0; previous = null })
  win.addEventListener('blur', stop)
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) stop() })
  reduce.addEventListener('change', stop)
  new win.MutationObserver(stop).observe(game, { attributes: true, attributeFilter: ['data-scene', 'data-phase'] })
}
