import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dialoguePlacement, dialogueWidth, placeRelative, placementClearOf, relativeBox } from '../src/dialogue-anchor.js'
import { pebblePoints, inkRevealPoint } from '../src/liquid-dialogue.js'

test('the cave line aims sideways at face height even with the checklist in the way', () => {
  const bounds = { width: 1728, height: 996, topInset: 96 }
  const panel = { left: 36, right: 368, top: 96, bottom: 345 }
  const bubble = { width: 520, height: 225 }
  for (const x of [632, 804, 1080]) {
    const body = { left: x, top: 284, width: 176, height: 248 }
    const placed = placementClearOf(body, bubble, bounds, panel)
    const { tail, tailY, left, top } = placed
    assert.match(tail, /^side-/)
    const points = pebblePoints(bubble.width, bubble.height, tail, tailY)
    const right = tail === 'side-right'
    const tip = points.reduce((a, b) => (right ? a.x > b.x : a.x < b.x) ? a : b)
    assert.ok(Math.abs(top + tip.y - (body.top + body.height * .54)) <= .5)
    const gap = right ? body.left - left - tip.x : left + tip.x - body.left - body.width
    assert.ok(gap > 24 && gap < 46)
    for (const p of points) {
      assert.ok(left + p.x > panel.right || top + p.y > panel.bottom)
      assert.ok(left + p.x > 0 && left + p.x < bounds.width)
    }
    for (const progress of [0, .15, .5, .9, 1]) {
      const ink = inkRevealPoint(tip, bubble.width, bubble.height, tail, progress, tailY)
      assert.ok(Math.hypot(ink.x - tip.x, ink.y - tip.y) < .01)
    }
  }
})

test('short headroom moves the whole bubble beside either speaker, away from the face', () => {
  const bounds = { width: 1400, height: 800, topInset: 90 }
  for (const body of [
    { left: 700, top: 130, width: 320, height: 360 },
    { left: 100, top: 90, width: 250, height: 330 },
  ]) {
    const bubble = { width: dialogueWidth(body, bounds, 470), height: 200 }
    const placed = dialoguePlacement(body, bubble, bounds)
    assert.ok(placed.top >= bounds.topInset)
    const outline = pebblePoints(bubble.width, bubble.height, placed.tail)
    assert.ok(outline.every(p => p.x + placed.left < body.left || p.x + placed.left > body.left + body.width))
  }
})

test('below-actor fallback has an upward tail whose tip remains outside the character', () => {
  const body = { left: 90, top: 80, width: 220, height: 160 }
  const bubble = { width: 352, height: 160 }
  const placed = dialoguePlacement(body, bubble, { width: 400, height: 800 })
  assert.match(placed.tail, /-up$/)
  for (const p of pebblePoints(bubble.width, bubble.height, placed.tail)) {
    assert.ok(p.y + placed.top > body.top + body.height)
    assert.deepEqual(inkRevealPoint(p, bubble.width, bubble.height, placed.tail, 1), p)
  }
})

test('when no tail placement fits, a short-screen caption keeps its controls on screen', () => {
  const body = { left: 140, top: 230, width: 110, height: 250 }
  const bubble = { width: 340, height: 150 }
  const bounds = { width: 390, height: 600 }
  const placed = dialoguePlacement(body, bubble, bounds)
  assert.equal(placed.tail, 'none')
  assert.ok(placed.top >= 76 && placed.top + bubble.height <= bounds.height - 24)
  assert.ok(pebblePoints(bubble.width, bubble.height, placed.tail).every(p => p.y <= bubble.height))
})

test('the bubble holds still while Squidly floats and only follows real travel', async () => {
  const frame = { left: 200, top: 300, width: 360, height: 410 }
  const body = { left: 290, top: 380, width: 180, height: 230 }
  const fit = relativeBox(body, frame)
  const round = box => Object.fromEntries(Object.entries(box).map(([key, value]) => [key, Math.round(value * 1000) / 1000]))
  assert.deepEqual(round(placeRelative(fit, frame)), body)
  // Swimming moves and rescales the container; the body travels with it.
  const swum = placeRelative(fit, { left: 600, top: 250, width: 288, height: 328 })
  assert.deepEqual(round(swum), { left: 672, top: 314, width: 144, height: 184 })
  // Bobbing happens inside the container, so the anchor (and bubble) do not change.
  const bounds = { width: 1400, height: 800, topInset: 90 }, bubble = { width: 420, height: 160 }
  const still = dialoguePlacement(placeRelative(fit, frame), bubble, bounds)
  for (const bob of [0, -7, -14, -3]) assert.deepEqual(dialoguePlacement(placeRelative(fit, frame), bubble, bounds), still, `float ${bob}px`)
  assert.ok(Number.isFinite(relativeBox(body, { left: 0, top: 0, width: 0, height: 0 }).left))
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  const follow = main.slice(main.indexOf('const followMascotWithDialogue'), main.indexOf('const renderDialogueText'))
  assert.match(follow, /const frame = npc \? body : elements\.mascotHost\.parentElement/)
  assert.match(follow, /const fit = relativeBox\(body\.getBoundingClientRect\(\), frame\.getBoundingClientRect\(\)\)/)
  // Measured once: the per-frame update reads only the still container.
  const update = follow.slice(follow.indexOf('const updatePosition'))
  assert.doesNotMatch(update, /body\.getBoundingClientRect/)
  assert.match(update, /placeRelative\(fit, frame\.getBoundingClientRect\(\)\)/)
})

test('a speech bubble keeps clear of the chapter checklist on screen', () => {
  const bounds = { width: 1440, height: 900, topInset: 94 }, bubble = { width: 460, height: 130 }
  const body = { left: 150, top: 300, width: 200, height: 230 }
  const panel = { left: 24, top: 96, right: 324, bottom: 330 }
  const usual = dialoguePlacement(body, bubble, bounds)
  assert.ok(usual.left < panel.right && usual.top < panel.bottom, 'the usual spot would cover the checklist')
  const clear = placementClearOf(body, bubble, bounds, panel)
  const overlaps = clear.left < panel.right && clear.left + bubble.width > panel.left && clear.top < panel.bottom && clear.top + bubble.height * 1.14 > panel.top
  assert.equal(overlaps, false)
  // Far from the checklist, or with none on screen, nothing changes.
  const away = { ...body, left: 900 }
  assert.deepEqual(placementClearOf(away, bubble, bounds, panel), dialoguePlacement(away, bubble, bounds))
  assert.deepEqual(placementClearOf(body, bubble, bounds, null), usual)
})
