import test from 'node:test'
import assert from 'node:assert/strict'
import { journeyPoint, journeyStops, journeyArtBounds } from '../src/journey-data.js'
import { attachJourneyCamera } from '../src/journey-camera.js'
import { journeySnapshot } from '../src/journey-data.js'
import { createJourneyLayout } from '../src/journey-layout.js'

test('the drawn trail visits every checkpoint and stays continuous', () => {
  journeyStops.forEach((stop, i) => assert.deepEqual(journeyPoint(i), { x: stop.x, y: stop.y }))
  for (const i of [1, 2]) {
    const before = journeyPoint(i - .0001), at = journeyPoint(i), after = journeyPoint(i + .0001)
    assert.ok(Math.abs((at.x - before.x) - (after.x - at.x)) < .00001)
    assert.ok(Math.abs((at.y - before.y) - (after.y - at.y)) < .00001)
  }
})

const setup = (reduce = false, options = {}) => {
  let now = 0, id = 0
  const frames = new Map(), values = {}, events = {}
  const win = { requestAnimationFrame(fn) { frames.set(++id, fn); return id }, cancelAnimationFrame(key) { frames.delete(key) }, addEventListener(key, fn) { events[key] = fn } }
  const world = { style: { setProperty(key, value) { values[key] = value } }, ownerDocument: { defaultView: win } }
  const viewport = { clientWidth: 1200, clientHeight: 800 }
  const media = { matches: reduce, addEventListener(key, fn) { events[key] = fn } }
  const camera = attachJourneyCamera(world, viewport, media, options)
  const tick = (count = 1) => {
    for (let i = 0; i < count; i++) { now += 1000 / 60; const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(fn => fn(now)) }
  }
  return { camera, world, viewport, frames, values, events, tick }
}

const projected = (world, point) => {
  const [x, y, scale] = world.style.transform.match(/-?[\d.]+(?:e[+-]?\d+)?/g).map(Number)
  return { x: x + point.x * 15.36 * scale, y: y + point.y * 10.24 * scale }
}

test('regression: skipping the middle chapter never bobs vertically through its trail bend', () => {
  const t = setup()
  t.camera.open(0); t.tick(240)
  const before = projected(t.world, journeyStops[2])
  t.camera.focus(2)
  for (let i = 0; i < 240; i++) {
    t.tick()
    const point = projected(t.world, journeyStops[2])
    assert.ok(Math.abs(point.y - before.y) < .01, `checkpoint drifted ${point.y - before.y}px vertically`)
  }
})

test('regression: opening zoom holds the selected checkpoint at one screen anchor on every frame', () => {
  const t = setup()
  t.camera.open(1)
  for (let i = 0; i < 120; i++) {
    t.tick()
    const point = projected(t.world, journeyStops[1])
    assert.ok(Math.abs(point.x - 600) < .01 && Math.abs(point.y - 384) < .01, `opening anchor moved to ${point.x}, ${point.y}`)
  }
})

test('regression: Whole map to every chapter follows one steady screen-space line during zoom', () => {
  for (let index = 0; index < journeyStops.length; index++) {
    const t = setup()
    t.camera.open(0); t.tick(240); t.camera.showAll(); t.tick(240)
    const start = projected(t.world, journeyStops[index])
    let previous = start
    t.camera.focus(index)
    for (let frame = 0; frame < 240; frame++) {
      t.tick()
      const point = projected(t.world, journeyStops[index])
      for (const [axis, centre] of [['x', 600], ['y', 384]]) {
        assert.ok(Math.abs(point[axis] - centre) <= Math.abs(previous[axis] - centre) + .01, `chapter ${index}: ${axis} reversed during zoom`)
      }
      const cross = (point.x - 600) * (start.y - 384) - (point.y - 384) * (start.x - 600)
      const lineDistance = Math.abs(cross) / Math.max(1, Math.hypot(start.x - 600, start.y - 384))
      assert.ok(lineDistance < .01, `chapter ${index}: zoom bent the anchor path by ${lineDistance}px`)
      previous = point
    }
  }
})

test('chapter selection travels progressively, retargets without snapping and settles centered', () => {
  const t = setup()
  t.camera.open(0); t.tick(240)
  const initial = t.world.style.transform
  t.camera.focus(2)
  assert.equal(t.world.style.transform, initial)
  t.tick(10)
  assert.notEqual(t.world.style.transform, initial)
  const moving = t.world.style.transform
  t.camera.focus(1)
  assert.equal(t.world.style.transform, moving)
  t.tick(240)
  const scale = t.values['--map-scale']
  const point = journeyPoint(1)
  assert.equal(t.world.style.transform, `translate(${600 - point.x * 15.36 * scale}px, ${384 - point.y * 10.24 * scale}px) scale(${scale})`)
  assert.equal(t.frames.size, 0)
})

test('interrupting Whole map zoom and closing/reopening preserve the live presentation', () => {
  const t = setup()
  t.camera.open(0); t.tick(240)
  t.camera.showAll(); t.tick(12)
  const midway = t.world.style.transform
  t.camera.focus(2)
  assert.equal(t.world.style.transform, midway)
  t.tick(6)
  const interrupted = t.world.style.transform
  t.camera.focus(1)
  assert.equal(t.world.style.transform, interrupted)
  t.tick(240)
  const point = projected(t.world, journeyStops[1])
  assert.ok(Math.abs(point.x - 600) < .01 && Math.abs(point.y - 384) < .01)
  t.camera.stop(); assert.equal(t.frames.size, 0)
  t.camera.open(3); t.tick(240)
  assert.deepEqual(projected(t.world, journeyStops[3]), { x: 600, y: 384 })
})

test('short landscape overview keeps pins separated and focus keeps landmark tops below tools', () => {
  for (const [width, height] of [[568, 320], [640, 360], [740, 420], [390, 700]]) {
    const t = setup()
    Object.assign(t.viewport, { clientWidth: width, clientHeight: height })
    t.camera.open(0); t.tick(240)
    const focused = projected(t.world, journeyStops[0])
    assert.ok(focused.y - 250 * t.values['--map-scale'] >= (height <= 540 ? 76 : 112) - .01)
    t.camera.showAll(); t.tick(240)
    for (let a = 0; a < journeyStops.length; a++) for (let b = a + 1; b < journeyStops.length; b++) {
      const p = projected(t.world, journeyStops[a]), q = projected(t.world, journeyStops[b])
      assert.ok(Math.hypot(q.x - p.x, q.y - p.y) > 76, `${width}×${height}: markers ${a} and ${b} overlap`)
    }
  }
})

test('overview scale remains finite and positive on extremely short viewports', () => {
  const t = setup()
  for (const height of [220, 180]) {
    t.viewport.clientHeight = height
    t.camera.open(0); t.camera.showAll(); t.tick(240)
    assert.ok(Number.isFinite(t.values['--map-scale']) && t.values['--map-scale'] > 0)
  }
})

test('extended artwork covers the whole viewport, including portrait and ultrawide overview', () => {
  for (const [width, height] of [[390, 932], [320, 900], [1200, 800], [1920, 1080], [3440, 1440], [568, 320]]) {
    const t = setup()
    Object.assign(t.viewport, { clientWidth: width, clientHeight: height })
    const check = () => {
      const [x, y, scale] = t.world.style.transform.match(/-?[\d.]+(?:e[+-]?\d+)?/g).map(Number)
      const b = journeyArtBounds
      assert.ok(x + b.left * scale <= .01 && y + b.top * scale <= .01)
      assert.ok(x + (b.left + b.width) * scale >= width - .01)
      assert.ok(y + (b.top + b.height) * scale >= height - .01)
    }
    t.camera.open(0); t.tick(240); t.camera.showAll(); t.tick(240); check()
    for (let index = 0; index < 4; index++) { t.camera.focus(index); t.tick(240); check() }
  }
})

test('overview, resize and close have no perpetual animation or hover-driven camera zoom', () => {
  const t = setup()
  t.camera.open(0); t.tick(240)
  const normal = t.values['--map-scale']
  assert.equal(t.camera.hover, undefined)
  t.camera.showAll(); t.tick(240)
  assert.ok(t.values['--map-scale'] < normal)
  t.viewport.clientWidth = 390; t.events.resize(); t.tick(240)
  assert.ok(t.values['--map-scale'] < .3)
  t.camera.focus(3); t.tick(5); t.camera.stop()
  assert.equal(t.frames.size, 0)
  t.events.resize(); assert.equal(t.frames.size, 0)
})

test('reduced-motion mode changes viewpoint without panning or zooming animation', () => {
  const t = setup(true)
  t.camera.open(0); t.tick()
  t.camera.focus(3); t.tick()
  assert.equal(t.frames.size, 0)
  const scale = t.values['--map-scale'], point = journeyPoint(3)
  assert.equal(t.world.style.transform, `translate(${600 - point.x * 15.36 * scale}px, ${384 - point.y * 10.24 * scale}px) scale(${scale})`)
})

const worldPoint = (world, point) => {
  const [x, y, scale] = world.style.transform.match(/-?[\d.]+(?:e[+-]?\d+)?/g).map(Number)
  return { x: x + point.x * scale, y: y + point.y * scale }
}

test('horizontal overview to any lesson keeps its anchor on a straight, monotonic screen path', () => {
  const layout = createJourneyLayout(journeySnapshot(0, 0).stops)
  for (const section of layout.sections) {
    const t = setup(false, { layout })
    t.camera.open(0); t.tick(180); t.camera.showAll(); t.tick(180)
    const target = section.lessons.at(-1)
    const start = worldPoint(t.world, target)
    let previous = start
    t.camera.focusLesson(target, section.index)
    for (let i = 0; i < 180; i++) {
      t.tick()
      const point = worldPoint(t.world, target)
      assert.ok(Math.abs(point.x - 600) <= Math.abs(previous.x - 600) + .01)
      assert.ok(Math.abs(point.y - 384) <= Math.abs(previous.y - 384) + .01)
      const cross = (point.x - 600) * (start.y - 384) - (point.y - 384) * (start.x - 600)
      assert.ok(Math.abs(cross) / Math.max(1, Math.hypot(start.x - 600, start.y - 384)) < .01)
      previous = point
    }
    assert.ok(Math.abs(previous.x - 600) < .01 && Math.abs(previous.y - 384) < .01)
  }
})

test('dragging interrupts a zoom at its presentation, follows the pointer, then settles with momentum', () => {
  const layout = createJourneyLayout(journeySnapshot(0, 0).stops)
  const t = setup(false, { layout })
  t.camera.open(1); t.tick(180)
  const lesson = layout.sections[2].lessons[1]
  t.camera.focusLesson(lesson, 2); t.tick(9)
  const before = worldPoint(t.world, lesson)
  t.camera.beginPan(); t.camera.panBy(-70, true)
  const dragged = worldPoint(t.world, lesson)
  assert.ok(Math.abs(dragged.x - before.x + 70) < .001)
  assert.ok(Math.abs(dragged.y - before.y) < .001)
  t.camera.endPan(-500); t.tick(180)
  const resting = worldPoint(t.world, lesson)
  assert.ok(resting.x < dragged.x)
  assert.equal(t.frames.size, 0)
  const presentation = t.world.style.transform
  t.camera.focus(3)
  assert.equal(t.world.style.transform, presentation)
  t.tick(180)
  assert.ok(Math.abs(worldPoint(t.world, layout.sections[3].center).x - 600) < .01)
})
