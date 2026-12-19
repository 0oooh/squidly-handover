import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { attachLiquidDialogue, createLiquidSurface, pebblePoints, smoothOutline, inkRevealPoint, inkTextReveal } from '../src/liquid-dialogue.js'

const settle = (surface, count = 600, fps = 60) => {
  let active
  for (let i = 0; i < count; i++) active = surface.step(1 / fps)
  return active
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const resting = () => {
  const surface = createLiquidSurface()
  surface.resize(470, 160, 'left')
  surface.open(true, true)
  return surface
}

test('ink entrance stays attached to its tail, mirrors and settles to the exact authored outline', () => {
  for (const side of ['left', 'right', 'center']) {
    const points = pebblePoints(470, 160, side)
    const tip = { x: 470 * (side === 'center' ? .445 : side === 'right' ? .985 : .015), y: 160 * 1.14 }
    for (const progress of [0, .1, .35, .6, .9, 1]) {
      assert.ok(distance(inkRevealPoint(tip, 470, 160, side, progress), tip) < .001)
      points.forEach(point => {
        const ink = inkRevealPoint(point, 470, 160, side, progress)
        assert.ok(Number.isFinite(ink.x) && Number.isFinite(ink.y))
        if (progress === 1) assert.deepEqual(ink, point)
      })
    }
  }
  const p = { x: 390, y: 60 }
  for (const progress of [.1, .4, .8]) {
    const left = inkRevealPoint(p, 470, 160, 'left', progress)
    const right = inkRevealPoint({ x: 470 - p.x, y: p.y }, 470, 160, 'right', progress)
    assert.ok(Math.abs(left.x + right.x - 470) < .001)
    assert.ok(Math.abs(left.y - right.y) < .001)
  }
})

test('ink travels as a thin jet before blooming; text waits until the body is ready', () => {
  const point = { x: 440, y: 25 }
  const jet = inkRevealPoint(point, 470, 160, 'left', .3)
  const bloom = inkRevealPoint(point, 470, 160, 'left', .8)
  assert.ok(jet.x > 150 && jet.y > 100)
  assert.ok(bloom.y < jet.y - 50)
  assert.equal(inkTextReveal(.9), 0)
  assert.ok(inkTextReveal(.95) > .4 && inkTextReveal(.95) < .6)
  assert.equal(inkTextReveal(1), 1)
})

test('pebble is one closed curved surface, with exactly mirrored left/right tails', () => {
  const left = pebblePoints(470, 160), right = pebblePoints(470, 160, 'right')
  assert.equal(left.length, 56)
  left.forEach((p, i) => { assert.ok(Math.abs(p.x + right[i].x - 470) < 1e-9); assert.equal(p.y, right[i].y) })
  assert.ok(left.some(p => p.y > 160))
  const d = smoothOutline(left)
  assert.ok(d.startsWith('M') && d.endsWith('Z'))
  assert.equal((d.match(/C/g) ?? []).length, 56)
  assert.ok(!/NaN|Infinity/.test(d))
  const center = pebblePoints(330, 144, 'center')
  const tip = center.reduce((lowest, point) => point.y > lowest.y ? point : lowest)
  assert.ok(tip.x > 330 * .4 && tip.x < 330 * .6)
})

test('both 44px controls clear the moving rim on short and multiline bubbles', () => {
  const surface = resting()
  for (const side of ['left', 'right', 'center', 'left-up', 'right-up', 'center-up', 'none', 'side-left', 'side-right']) {
    for (const [width, height, right, bottom] of [
      [260, 213, 64, 44], [330, 167, 64, 44], [350, 442, 66, 44],
      [470, 211, 72, 50], [592, 315, 66, 45], [635, 240, 72, 50], [752, 490, 72, 50],
    ]) {
      surface.resize(width, height, side)
      for (const t of [0, 1, 3, 7.5, 13, 18, 24.5]) {
        const points = surface.outline(t)
        for (const dx of [22, 76]) {
          const x = width - right - dx, y = height - bottom - 22
          let inside = false
          for (const [index, a] of points.entries()) {
            const b = points[(index + 1) % points.length]
            const vx = b.x - a.x, vy = b.y - a.y
            if ((a.y > y) !== (b.y > y) && x < a.x + (y - a.y) * vx / vy) inside = !inside
            const u = Math.min(1, Math.max(0, ((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy)))
            assert.ok(Math.hypot(x - a.x - u * vx, y - a.y - u * vy) > 26, `${side}, ${width}x${height}`)
          }
          assert.ok(inside)
        }
      }
    }
  }
})

test('opening grows from the tail, can be interrupted, and reports settled spring state', () => {
  const surface = resting()
  surface.open(true)
  assert.equal(surface.reveal, 0)
  settle(surface, 7)
  const progress = surface.reveal, partial = surface.outline()
  assert.ok(progress > 0 && progress < 1)
  surface.open(false)
  assert.equal(surface.reveal, progress)
  assert.deepEqual(surface.outline(), partial)
  assert.equal(settle(surface), false)
  assert.equal(surface.reveal, 1)
})

test('contact dents the nearby rim; long drags are bounded and releasing settles at the original outline', () => {
  for (const fps of [30, 60, 120]) {
    const surface = resting(), base = surface.outline()
    surface.press(450, 70)
    surface.step(1 / fps)
    const pressed = surface.outline()
    const near = base.findIndex(p => p.x > 460), far = base.findIndex(p => p.x < 10)
    assert.ok(distance(pressed[near], base[near]) > distance(pressed[far], base[far]))
    surface.drag(10000, -10000)
    settle(surface, fps, fps)
    surface.outline().forEach((point, i) => assert.ok(distance(point, base[i]) < 75))
    surface.release()
    assert.equal(settle(surface, fps * 8, fps), false)
    surface.outline().forEach((point, i) => assert.ok(distance(point, base[i]) < .001))
  }
})

test('re-grabbing a different spot during recoil does not teleport the surface', () => {
  const surface = resting()
  surface.press(450, 70); surface.drag(570, 70); settle(surface, 30)
  surface.release(); surface.step(1 / 60)
  const before = surface.outline()
  surface.press(80, 30)
  assert.deepEqual(surface.outline(), before)
  surface.drag(30, 10); surface.step(1 / 60)
  surface.release()
  assert.equal(settle(surface), false)
})

test('a released contact cannot be dragged again without a new press', () => {
  const surface = resting()
  surface.press(450, 70); surface.drag(570, 70); settle(surface, 30)
  surface.release(); settle(surface)
  const rest = surface.outline()
  surface.drag(20, 20); surface.step(1 / 60)
  assert.deepEqual(surface.outline(), rest)
})

test('idle motion changes the outline without input, stays bounded and preserves the quiet tail', () => {
  for (const side of ['left', 'right', 'center']) {
    const surface = resting()
    surface.resize(470, 160, side)
    const base = surface.outline()
    assert.deepEqual(surface.outline(0), base)
    const first = surface.outline(1), later = surface.outline(3)
    assert.ok(first.some((point, i) => distance(point, later[i]) > 3))
    for (let time = 0; time <= 60; time += .25) {
      surface.outline(time).forEach((point, i) => {
        assert.ok(distance(point, base[i]) <= 7.201)
        if (base[i].y > 160 * 1.1) assert.ok(distance(point, base[i]) < 1.1)
      })
    }
    // Touch motion adds to, rather than restarts, the continuous idle phase.
    const beforePress = surface.outline(3)
    surface.press(450, 70)
    assert.deepEqual(surface.outline(3), beforePress)
    surface.step(1 / 60)
    assert.notDeepEqual(surface.outline(3), beforePress)
  }
})

const setup = (reduce = false) => {
  const events = {}, documentEvents = {}, windowEvents = {}, frames = new Map(), captured = new Set()
  let stamp = 0, frameId = 0, resize, mutation
  const media = { matches: reduce, addEventListener(name, callback) { events[`media:${name}`] = callback } }
  const win = {
    matchMedia: () => media,
    requestAnimationFrame(callback) { frames.set(++frameId, callback); return frameId },
    cancelAnimationFrame(id) { frames.delete(id) },
    addEventListener(name, callback) { windowEvents[name] = callback },
    ResizeObserver: class { constructor(callback) { resize = callback } observe() {} },
    MutationObserver: class { constructor(callback) { mutation = callback } observe() {} },
  }
  const attributes = {}, style = {}, svgAttributes = {}
  const path = { setAttribute(key, value) { attributes[key] = value } }
  const svg = { querySelector: () => path, setAttribute(key, value) { svgAttributes[key] = value } }
  const doc = { hidden: false, defaultView: win, addEventListener(name, callback) { documentEvents[name] = callback } }
  const element = {
    ownerDocument: doc, offsetWidth: 470, offsetHeight: 160, hidden: false,
    dataset: { kind: 'squidly', tail: 'left' }, querySelector: () => svg,
    style: { setProperty(key, value) { style[key] = value } },
    getBoundingClientRect: () => ({ left: 100, top: 100 }),
    addEventListener(name, callback) { events[name] = callback },
    setPointerCapture(id) { captured.add(id) }, hasPointerCapture: id => captured.has(id),
    releasePointerCapture(id) { captured.delete(id) },
  }
  const motion = attachLiquidDialogue(element)
  const tick = (count = 1) => {
    for (let i = 0; i < count; i++) {
      stamp += 1000 / 60
      const callbacks = [...frames.values()]; frames.clear()
      callbacks.forEach(callback => callback(stamp))
    }
  }
  const event = (x = 500, y = 170, pointerId = 1, control = false) => ({
    clientX: x, clientY: y, pointerId, button: 0, isPrimary: true,
    target: { closest: () => control ? {} : null },
  })
  return { motion, element, events, documentEvents, windowEvents, doc, media, tick, frames, captured, attributes, svgAttributes, style, event, resize: () => resize(), mutation: () => mutation() }
}

test('pointer capture isolates the held finger, button gestures stay untouched and no text is transformed', () => {
  const h = setup()
  h.motion.present(); h.tick(600)
  assert.equal(h.frames.size, 1)
  const rest = h.attributes.d
  h.events.pointerdown(h.event(510, 170, 1, true))
  assert.equal(h.captured.size, 0)
  h.events.pointerdown(h.event()); h.tick(4)
  assert.notEqual(h.attributes.d, rest)
  assert.ok(h.captured.has(1))
  h.events.pointerdown(h.event(200, 170, 2))
  h.events.pointercancel(h.event(200, 170, 2))
  assert.ok(h.captured.has(1) && !h.captured.has(2))
  h.events.pointermove(h.event(700, 250)); h.tick(12)
  h.events.pointerup(h.event(700, 250)); h.tick(600)
  assert.equal(h.captured.size, 0)
  assert.equal(h.frames.size, 1) // The touch has ended; the quiet idle ripple continues.
  assert.deepEqual(Object.keys(h.style), ['--dialogue-reveal'])
})

test('hide, blur, lost capture, visibility and reduced motion release the gesture without stale animation', () => {
  for (const [cancel, expectedFrames] of [
    [h => h.motion.hide(), 0],
    [h => h.windowEvents.blur(), 1],
    [h => h.events.lostpointercapture(h.event()), 1],
    [h => { h.doc.hidden = true; h.documentEvents.visibilitychange() }, 0],
    [h => { h.media.matches = true; h.events['media:change']() }, 0],
  ]) {
    const h = setup()
    h.motion.present(); h.tick(600)
    h.events.pointerdown(h.event()); h.events.pointermove(h.event(700, 250)); h.tick(8)
    cancel(h); h.tick(600)
    assert.equal(h.captured.size, 0)
    assert.equal(h.frames.size, expectedFrames)
    assert.equal(h.element.dataset.liquidHeld, undefined)
  }
  const h = setup(true)
  h.motion.present()
  assert.equal(h.style['--dialogue-reveal'], 1)
  assert.equal(h.frames.size, 0)
  h.events.pointerdown(h.event())
  assert.equal(h.captured.size, 0)
})

test('idle RAF runs only for visible character bubbles and resumes smoothly after a hidden tab', () => {
  const h = setup()
  h.motion.present(); h.tick(240)
  const first = h.attributes.d
  h.tick(60)
  assert.notEqual(h.attributes.d, first)
  assert.equal(h.style['--dialogue-reveal'], 1)
  h.doc.hidden = true; h.documentEvents.visibilitychange()
  const paused = h.attributes.d
  h.tick(600)
  assert.equal(h.frames.size, 0)
  assert.equal(h.attributes.d, paused)
  h.doc.hidden = false; h.documentEvents.visibilitychange()
  assert.equal(h.attributes.d, paused)
  h.tick(60)
  assert.equal(h.frames.size, 1)
  assert.notEqual(h.attributes.d, paused)
  h.media.matches = true; h.events['media:change']()
  const reduced = h.attributes.d
  h.tick(120)
  assert.equal(h.frames.size, 0)
  assert.equal(h.attributes.d, reduced)
  h.media.matches = false; h.events['media:change'](); h.tick(60)
  assert.equal(h.frames.size, 1)
  assert.notEqual(h.attributes.d, reduced)
  h.element.dataset.kind = 'narrator'; h.motion.present(); h.tick(60)
  assert.equal(h.frames.size, 0)
  h.element.dataset.kind = 'squidly'; h.motion.present(); h.tick(60)
  h.motion.hide(); h.tick(60)
  assert.equal(h.frames.size, 0)
})

test('hiding during opening or a drag freezes the current outline instead of snapping to rest', () => {
  for (const drag of [false, true]) {
    const h = setup()
    h.motion.present(); h.tick(drag ? 120 : 3)
    if (drag) { h.events.pointerdown(h.event()); h.events.pointermove(h.event(700, 250)); h.tick(8) }
    const before = h.attributes.d, reveal = h.style['--dialogue-reveal']
    h.doc.hidden = true; h.documentEvents.visibilitychange(); h.tick(240)
    assert.equal(h.captured.size, 0)
    assert.equal(h.frames.size, 0)
    assert.equal(h.attributes.d, before)
    assert.equal(h.style['--dialogue-reveal'], reveal)
    h.doc.hidden = false; h.documentEvents.visibilitychange()
    assert.equal(h.attributes.d, before)
    h.tick(60)
    assert.notEqual(h.attributes.d, before)
    assert.equal(h.style['--dialogue-reveal'], 1)
  }
})

test('narration remains static; resize/tail updates preserve a valid surface', () => {
  const h = setup()
  h.element.dataset.kind = 'narrator'; h.motion.present(); h.tick(2)
  assert.equal(h.style['--dialogue-reveal'], 1)
  h.events.pointerdown(h.event())
  assert.equal(h.captured.size, 0)
  h.element.dataset.kind = 'squidly'; h.motion.present(); h.tick(600)
  const left = h.attributes.d
  h.element.dataset.tail = 'right'; h.mutation()
  assert.notEqual(h.attributes.d, left)
  h.element.dataset.tail = 'side-left'; h.element.dataset.tailY = '55'; h.mutation()
  assert.match(h.attributes.d, /-42\.30 55\.00/)
  h.element.dataset.tailY = '80'; h.mutation()
  assert.match(h.attributes.d, /-42\.30 80\.00/)
  h.element.offsetWidth = 320; h.resize()
  assert.equal(h.svgAttributes.viewBox, '0 0 320 160')
  assert.ok(!/NaN|Infinity/.test(h.attributes.d))
})

test('the real game presents and hides the surface, and the preview no longer overrides its design', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  const preview = await readFile(new URL('../ui-preview.css', import.meta.url), 'utf8')
  assert.match(main, /attachLiquidDialogue\(elements\.dialogue\)/)
  assert.match(main, /liquidDialogue\.present\(\)/)
  assert.match(main, /const hideDialogue = \(\) => \{\s*stopDialogueAnchor\(\)\s*liquidDialogue\.hide\(\)/)
  assert.doesNotMatch(preview, /\.dialogue\[data-kind=/)
})
