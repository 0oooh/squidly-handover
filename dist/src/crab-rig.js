// Retain the painted character. SVG clips make joints from the same texture;
// there is no second character design, canvas loop or 3D scene.
const limbs = [
  { name: 'left-legs', path: 'M55 273L196 267L203 323L200 486H55Z', pivot: [190, 300], amplitude: 2 },
  { name: 'right-legs', path: 'M475 359L503 311L547 301L672 326L681 480H488Z', pivot: [516, 326], amplitude: 2 },
  { name: 'low-claw', path: 'M204 295Q240 260 280 289Q359 309 363 406L337 443L276 446L205 395Z', pivot: [237, 302], amplitude: 3 },
  { name: 'raised-claw', path: 'M543 240L547 115L619 22L755 20L757 238L608 270Z', pivot: [584, 242], amplitude: 5 },
]
export const crabGaze = (target, rect) => {
  // The painting faces right; the whole rig is mirrored to face Squidly left.
  const dx = (target.x - (rect.left + rect.width * .49)) / Math.max(rect.width, 1)
  const dy = (target.y - (rect.top + rect.height * .30)) / Math.max(rect.height, 1)
  return { x: -Math.tanh(dx * 1.4) * 9, y: Math.tanh(dy) * 6 }
}
export const crabVisible = scene => scene?.startsWith('chapter2-') || scene?.startsWith('chapter4-') || ['chapter5-friend', 'home-departure', 'tide-detail', 'tide-wide', 'tide-reveal', 'transition-crab', 'transition-reveal', 'garden-gate'].includes(scene)
export const crabIsSad = scene => ['chapter4-arrival', 'chapter4-understood', 'tide-detail', 'tide-wide', 'tide-reveal'].includes(scene)

export const attachCrabRig = (host, mascot, game) => {
  const doc = host.ownerDocument, win = doc.defaultView
  const texture = '<image href="./public/crab-guide.webp" width="768" height="512"/>'
  host.innerHTML = `<svg class="crab-rig" viewBox="0 0 768 512" aria-hidden="true" focusable="false">
    <defs>
      <clipPath id="crab-sad-mouth"><ellipse cx="410" cy="247" rx="43" ry="26"/></clipPath>
      ${limbs.map(limb => `<clipPath id="crab-${limb.name}"><path d="${limb.path}"/></clipPath>`).join('')}
      <clipPath id="crab-body-clip" clipPathUnits="userSpaceOnUse">
        <path clip-rule="evenodd" d="M0 0H768V512H0Z ${limbs.map(limb => limb.path).join(' ')}"/>
      </clipPath>
      <clipPath id="crab-eye-left"><ellipse cx="354" cy="157" rx="24" ry="28"/></clipPath>
      <clipPath id="crab-eye-right"><ellipse cx="455" cy="155" rx="24" ry="28"/></clipPath>
    </defs>
    <g transform="translate(768 0) scale(-1 1)">
      ${limbs.map(limb => `<g data-limb="${limb.name}"><g clip-path="url(#crab-${limb.name})">${texture}</g></g>`).join('')}
      <g data-part="body" clip-path="url(#crab-body-clip)">${texture}</g>
      <g class="crab-sad-face" opacity="0">
        <image href="./public/crab-sad-face.webp" width="768" height="512" clip-path="url(#crab-sad-mouth)"/>
        <path d="M334 119 Q352 117 366 108 M440 107 Q454 116 473 119" fill="none" stroke="#813732" stroke-width="7" stroke-linecap="round"/>
      </g>
      ${[[354, 157, 'left'], [455, 155, 'right']].map(([x, y, side]) => `<g clip-path="url(#crab-eye-${side})">
        <ellipse cx="${x}" cy="${y}" rx="24" ry="28" fill="#ffe4a5"/>
        <g class="crab-pupil"><ellipse cx="${x}" cy="${y}" rx="14" ry="20" fill="#48233e"/><ellipse cx="${x + 3}" cy="${y - 10}" rx="4.5" ry="5" fill="#fff9e8"/></g>
      </g>`).join('')}
    </g>
  </svg>`
  const joints = limbs.map(limb => ({ ...limb, node: host.querySelector(`[data-limb="${limb.name}"]`) }))
  const pupils = [...host.querySelectorAll('.crab-pupil')]
  const reduce = win.matchMedia('(prefers-reduced-motion: reduce)')
  let frame = 0, previous = 0, pointer = null, expiry = 0, gaze = { x: 7, y: 0 }
  const look = now => {
    const target = pointer && now - pointer.at < 2200 ? pointer : (() => {
      const rect = mascot.getBoundingClientRect()
      return { x: rect.left + rect.width * .5, y: rect.top + rect.height * .43 }
    })()
    const desired = crabGaze(target, host.getBoundingClientRect())
    const amount = reduce.matches ? 1 : 1 - Math.exp(-Math.min(64, now - (previous || now - 16)) / 95)
    gaze.x += (desired.x - gaze.x) * amount; gaze.y += (desired.y - gaze.y) * amount
    pupils.forEach(pupil => pupil.setAttribute('transform', `translate(${gaze.x.toFixed(2)} ${gaze.y.toFixed(2)})`))
  }
  const tick = now => {
    frame = 0
    if (doc.hidden || !crabVisible(game.dataset.scene)) { previous = 0; return }
    look(now)
    joints.forEach((limb, index) => {
      const sad = crabIsSad(game.dataset.scene)
      const angle = (sad && limb.name === 'raised-claw' ? 20 : 0) + (reduce.matches ? 0 : Math.sin(now * .0018 + index * 1.7) * limb.amplitude * (sad ? .3 : 1))
      limb.node.setAttribute('transform', `rotate(${angle.toFixed(2)} ${limb.pivot.join(' ')})`)
    })
    previous = now
    if (!reduce.matches) frame = win.requestAnimationFrame(tick)
  }
  const sync = () => {
    win.cancelAnimationFrame(frame); frame = 0; previous = 0
    host.querySelector('.crab-sad-face').setAttribute('opacity', crabIsSad(game.dataset.scene) ? '1' : '0')
    if (!doc.hidden && crabVisible(game.dataset.scene)) frame = win.requestAnimationFrame(tick)
  }
  doc.addEventListener('pointermove', event => {
    if (!event.isPrimary || event.pointerType === 'touch' || event.buttons) return
    pointer = { x: event.clientX, y: event.clientY, at: win.performance.now() }
    if (reduce.matches) {
      sync()
      win.clearTimeout(expiry)
      expiry = win.setTimeout(() => { pointer = null; sync() }, 2200)
    }
  }, { passive: true })
  const clear = () => { pointer = null; win.clearTimeout(expiry); if (reduce.matches) sync() }
  doc.addEventListener('pointerleave', clear); win.addEventListener('blur', clear)
  doc.addEventListener('visibilitychange', () => { clear(); sync() })
  reduce.addEventListener('change', sync)
  new win.MutationObserver(sync).observe(game, { attributes: true, attributeFilter: ['data-scene'] })
  sync()
}
