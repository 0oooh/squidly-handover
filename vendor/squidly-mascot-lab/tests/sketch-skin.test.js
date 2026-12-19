import test from 'node:test'
import assert from 'node:assert/strict'
import { createDefaultDefinition, validateDefinition } from '../src/model.js'
import { sampleAnimation } from '../src/motion.js'
import { buildMascotScene, createMascotSvg } from '../src/renderer.js'
import { svgDocument } from './svg-document.js'
import { buildSketchScene } from '../src/sketch-skin.js'

export const sketchDefinition = () => {
  const definition = createDefaultDefinition()
  Object.assign(definition.appearance, { renderMode: 'rigged-2d', skin: 'sketch', bodyColor: '#ad73e3', bodyShade: '#874fc5', eyeColor: '#302137' })
  return definition
}

test('skin selection leaves authored motion, expressions and schema unchanged', () => {
  const original = createDefaultDefinition(), skin = sketchDefinition()
  assert.ok(validateDefinition(skin).ok)
  assert.deepEqual(skin.animations, original.animations)
  assert.deepEqual(skin.expressions, original.expressions)
  for (const key of Object.keys(original.animations)) {
    for (let time = 0; time < 12000; time += 227) {
      const before = sampleAnimation(original, key, time)
      const after = sampleAnimation(skin, key, time)
      assert.deepEqual(after, before)
      const scene = buildMascotScene(skin.appearance, after.pose)
      assert.equal(scene.tentacles.length, 2, 'one shorter rear pair behind the integrated front arms')
      assert.equal(scene.eyes.length, 2)
      assert.doesNotMatch(JSON.stringify(scene), /NaN|undefined|Infinity/)
    }
  }
})

test('existing gaze, independent blink, three tentacle channels and jelly reach the new skin', () => {
  const { appearance, expressions } = sketchDefinition()
  const pose = structuredClone(expressions.neutral.pose), saved = structuredClone(pose)
  const base = buildMascotScene(appearance, pose)
  pose.gaze.x = 10
  const gaze = buildMascotScene(appearance, pose)
  assert.equal(gaze.eyes[0].path, base.eyes[0].path)
  assert.notEqual(gaze.eyes[0].pupil, base.eyes[0].pupil)
  pose.eyes.left.height = .055
  const blink = buildMascotScene(appearance, pose)
  assert.equal(blink.eyes[0].opacity, 0)
  assert.equal(blink.eyes[1].opacity, 1)
  pose.tentacles.offsets[0] = .5
  const left = buildMascotScene(appearance, pose)
  assert.notEqual(left.fins[0], base.fins[0])
  assert.equal(left.fins[1], base.fins[1])
  assert.notEqual(left.body, blink.body, 'front arms are part of the moving body outline')
  const deformed = buildMascotScene(appearance, saved, point => ({ ...point, x: point.x + 10, y: point.y + 20 }))
  for (const part of ['body', 'highlight', 'mouth', 'tongue']) assert.notEqual(deformed[part], base[part])
  assert.notEqual(deformed.eyes[0].pupil, base.eyes[0].pupil)
  assert.deepEqual(deformed.shadow, base.shadow)
  assert.notEqual(deformed.grainTransform, base.grainTransform, 'texture follows the rig and jelly translation')
  assert.deepEqual(expressions.neutral.pose, saved)
})

test('sketch smile closes the eyes continuously and surprise keeps upright eyes', () => {
  const { appearance, expressions } = sketchDefinition()
  const happy = buildMascotScene(appearance, expressions.joyful.pose)
  assert.ok(happy.eyes.every(eye => eye.opacity === 0))
  assert.equal(happy.browOpacity, 0)
  assert.ok(happy.tongueOpacity > .5)
  const compressed = structuredClone(expressions.neutral.pose)
  compressed.body.squash = .2
  assert.ok(buildMascotScene(appearance, compressed).eyes.every(eye => eye.opacity === 1))
  const surprised = buildMascotScene(appearance, expressions.surprised.pose)
  assert.ok(surprised.eyes.every(eye => eye.height > eye.width))
  for (let drive = 0; drive >= -.2; drive -= .01) {
    const pose = structuredClone(expressions.neutral.pose)
    pose.tentacles.offsets[1] = drive
    const scene = buildMascotScene(appearance, pose)
    assert.ok(scene.eyes.every(eye => eye.opacity >= 0 && eye.opacity <= 1))
  }
})

test('opposing front-arm motion does not create local contour folds at channel boundaries', () => {
  const { appearance, expressions } = sketchDefinition()
  const pose = structuredClone(expressions.neutral.pose)
  const base = buildMascotScene(appearance, pose)
  pose.tentacles.offsets = [.15, -.15, .15]
  const moved = buildMascotScene(appearance, pose)
  const points = path => [...path.matchAll(/[ML] (-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)])
  const before = points(base.body), after = points(moved.body)
  for (let i = 1; i < before.length; i++) {
    const length = list => Math.hypot(list[i][0] - list[i - 1][0], list[i][1] - list[i - 1][1])
    assert.ok(length(after) < length(before) * 2, `Contour edge ${i} stretched abruptly`)
  }
})

test('four clean front tips and two shorter rear arms survive every expression', () => {
  const { appearance, expressions } = sketchDefinition()
  const project = ([x, y]) => ({ x, y })
  for (const [name, { pose }] of Object.entries(expressions)) {
    const scene = buildSketchScene(appearance, pose, project)
    const points = [...scene.body.matchAll(/[ML] (-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [+x, +y])
    const tips = points.filter((point, i) => i > 0 && i < points.length - 1 && point[1] > 130
      && point[1] > points[i - 1][1] && point[1] >= points[i + 1][1])
    assert.equal(tips.length, 4, name)
    assert.equal(scene.tentacles.length, 2, name)
    assert.notEqual(scene.tentacles[0], scene.tentacles[1])
  }
})

test('each original motion channel deforms the integrated arms, not the upper mantle', () => {
  const { appearance, expressions } = sketchDefinition()
  const project = ([x, y]) => ({ x, y })
  const base = buildSketchScene(appearance, expressions.neutral.pose, project)
  for (let channel = 0; channel < 3; channel++) {
    const pose = structuredClone(expressions.neutral.pose)
    pose.tentacles.offsets[channel] = .15
    const moved = buildSketchScene(appearance, pose, project)
    assert.notEqual(moved.body, base.body, `arm channel ${channel}`)
    // First two curves cover the untouched head and left upper mantle.
    assert.deepEqual(moved.body.split(' L').slice(0, 25), base.body.split(' L').slice(0, 25))
  }
})

test('SVG renders stable vector nodes, local unique paints and updates every expression', () => {
  const { appearance, expressions } = sketchDefinition()
  const first = createMascotSvg(svgDocument, appearance, expressions.neutral.pose)
  const second = createMascotSvg(svgDocument, appearance, expressions.neutral.pose)
  const count = first.nodes.bodyGroup.children.length
  for (const { pose } of Object.values(expressions)) {
    first.update(appearance, pose)
    assert.equal(first.nodes.bodyGroup.children.length, count)
    assert.doesNotMatch(String(first.svg), /NaN|undefined|Infinity|<image|feTurbulence/)
  }
  const text = String(first.svg), other = String(second.svg)
  const ids = [...text.matchAll(/\bid="([^"]+)"/g)].map(match => match[1])
  for (const id of ids) assert.ok(!other.includes(`id="${id}"`))
  for (const [, id] of text.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(id), id)
  assert.equal(count, 23)
  assert.equal(first.nodes.tentacles.length, 2)
  assert.equal(first.nodes.body.getAttribute('class'), 'mascot-skin')
  const before = first.nodes.body.getAttribute('d')
  first.update({ ...appearance, bodyWidth: 245, bodyColor: '#9988aa' }, expressions.neutral.pose)
  assert.notEqual(first.nodes.body.getAttribute('d'), before)
  assert.match(String(first.svg), /stop-color="#9988aa"/)
})

test('smiles and blinks never draw an open eye and a closed arch together', () => {
  const { appearance, expressions } = sketchDefinition()
  for (let height = .04; height <= 1.2; height += .025) {
    for (let drive = 0; drive >= -.3; drive -= .007) {
      const pose = structuredClone(expressions.neutral.pose)
      pose.eyes.left.height = height
      pose.tentacles.offsets[1] = drive
      for (const eye of buildMascotScene(appearance, pose).eyes) {
        assert.equal(eye.opacity * eye.lidOpacity, 0, `height=${height}, drive=${drive}`)
      }
    }
  }
})

const project = ([x, y]) => ({ x, y })
const outline = path => [...path.matchAll(/[ML] (-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [+x, +y])
// How wide an arm is `rise` units above its tip: the nearest outline crossings either side.
const armWidth = (body, tip, rise) => {
  const points = outline(body), level = tip.y - rise, crossings = []
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length]
    if ((point[1] - level) * (next[1] - level) < 0) crossings.push(point[0] + (level - point[1]) / (next[1] - point[1]) * (next[0] - point[0]))
  })
  const left = Math.max(...crossings.filter(x => x <= tip.x)), right = Math.min(...crossings.filter(x => x >= tip.x))
  return right - left
}
// Front arm tips: the outline's local low points, with the angle the arm closes at.
const armTips = body => {
  const points = outline(body)
  return points.flatMap((point, i) => {
    if (i < 3 || i > points.length - 4 || point[1] <= 130 || point[1] <= points[i - 1][1] || point[1] < points[i + 1][1]) return []
    const [before, after] = [points[i - 3], points[i + 3]].map(other => [other[0] - point[0], other[1] - point[1]])
    const cosine = (before[0] * after[0] + before[1] * after[1]) / (Math.hypot(...before) * Math.hypot(...after))
    return [{ x: point[0], y: point[1], angle: Math.acos(cosine) * 180 / Math.PI }]
  })
}

test('pointed arms are an opt-in shape: longer, narrow and softly rounded at the tip, same mantle and face', () => {
  const definition = sketchDefinition(), { appearance, expressions } = definition
  const pointed = { ...appearance, tentacleTips: 'pointed' }
  assert.ok(validateDefinition({ ...definition, appearance: pointed }).ok)
  assert.equal(validateDefinition({ ...definition, appearance: { ...appearance, tentacleTips: 'spiky' } }).ok, false)
  assert.equal(buildSketchScene({ ...appearance, tentacleTips: 'round' }, expressions.neutral.pose, project).body,
    buildSketchScene(appearance, expressions.neutral.pose, project).body, 'round remains the default')
  for (const [name, { pose }] of Object.entries(expressions)) {
    const round = buildSketchScene(appearance, pose, project), sharp = buildSketchScene(pointed, pose, project)
    const blunt = armTips(round.body), tips = armTips(sharp.body)
    assert.equal(tips.length, 4, name)
    // Narrow a little above the end, yet no knife point: as soft as the gaps between arms.
    tips.forEach((tip, i) => {
      assert.ok(armWidth(sharp.body, tip, 12) < armWidth(round.body, blunt[i], 12) * .75, `${name} arm ${i} taper`)
      assert.ok(tip.angle > 80, `${name} arm ${i} tip ${Math.round(tip.angle)}°`)
    })
    assert.ok(Math.max(...tips.map(tip => tip.y)) > Math.max(...blunt.map(tip => tip.y)) + 8, name)
    assert.equal(sharp.tentacles.length, 2, name)
    assert.notDeepEqual(sharp.tentacles, round.tentacles)
    // Head and upper mantle, eyes, mouth and fins do not know which arms are worn.
    assert.deepEqual(sharp.body.split(' L').slice(0, 25), round.body.split(' L').slice(0, 25))
    for (const part of ['eyes', 'mouth', 'tongue', 'fins', 'highlight']) assert.deepEqual(sharp[part], round[part], `${name} ${part}`)
    assert.doesNotMatch(JSON.stringify(sharp), /NaN|undefined|Infinity/)
  }
})

test('tapered arms narrow along their length and preserve the face and original motion channels', () => {
  const definition = sketchDefinition(), { appearance, expressions } = definition
  const tapered = { ...appearance, tentacleTips: 'tapered' }
  assert.ok(validateDefinition({ ...definition, appearance: tapered }).ok)
  for (const [name, { pose }] of Object.entries(expressions)) {
    const previous = buildSketchScene({ ...appearance, tentacleTips: 'pointed' }, pose, project)
    const next = buildSketchScene(tapered, pose, project)
    assert.equal(armTips(next.body).length, 4, name)
    assert.notEqual(next.body, previous.body)
    assert.notDeepEqual(next.tentacles, previous.tentacles)
    for (const part of ['eyes', 'mouth', 'tongue', 'fins', 'highlight']) assert.deepEqual(next[part], previous[part], `${name} ${part}`)
    assert.doesNotMatch(JSON.stringify(next), /NaN|undefined|Infinity/)
  }
  const neutral = buildSketchScene(tapered, expressions.neutral.pose, project)
  for (const tip of armTips(neutral.body)) {
    const widths = [8, 16, 24].map(rise => armWidth(neutral.body, tip, rise))
    assert.ok(widths.every(Number.isFinite))
    assert.ok(widths[0] < widths[1] && widths[1] < widths[2], `continual taper: ${widths}`)
  }
})

test('rear arms are a clear step darker than the body shade in any colour', () => {
  const { appearance, expressions } = sketchDefinition()
  const light = hex => [1, 3, 5].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0)
  for (const bodyShade of ['#874fc5', '#3fa27a', '#f0f0f0']) {
    const { colors } = buildSketchScene({ ...appearance, bodyShade }, expressions.neutral.pose, project)
    assert.match(colors.rear, /^#[0-9a-f]{6}$/)
    assert.ok(light(colors.rear) < light(bodyShade) * .75)
    assert.ok(light(colors.rearDeep) < light(colors.rear), 'darkest where the arm tucks under the mantle')
  }
  const { svg } = createMascotSvg(svgDocument, appearance, expressions.neutral.pose)
  assert.match(String(svg), /stop-color="#5f378a"/)
})

test('follow-through bends each arm towards its tip and never reaches mantle, face or saved pose', () => {
  const { appearance, expressions } = sketchDefinition()
  const pointed = { ...appearance, tentacleTips: 'pointed' }
  const neutral = expressions.neutral.pose, saved = structuredClone(neutral)
  const moved = tentacles => ({ ...neutral, tentacles: { ...neutral.tentacles, ...tentacles } })
  for (const look of [appearance, pointed, { ...appearance, tentacleTips: 'tapered' }]) {
    const base = buildSketchScene(look, neutral, project)
    const trailed = buildSketchScene(look, moved({ trail: { x: -24, y: 10 } }), project)
    const before = outline(base.body), after = outline(trailed.body)
    const shift = i => Math.hypot(after[i][0] - before[i][0], after[i][1] - before[i][1])
    // The deepest tip follows almost fully, the arm roots hardly at all.
    const tip = before.reduce((best, point, i) => point[1] > before[best][1] ? i : best, 0)
    assert.ok(shift(tip) > 18, `tip moved ${shift(tip)}`)
    before.forEach((point, i) => {
      if (point[1] < 100) assert.ok(shift(i) < 1.5, `y=${point[1]} moved ${shift(i)}`)
      else if (point[1] < 126) assert.ok(shift(i) < shift(tip) / 3, `y=${point[1]} moved ${shift(i)}`)
    })
    assert.ok(after[tip][0] < before[tip][0] && after[tip][1] > before[tip][1])
    assert.notDeepEqual(trailed.tentacles, base.tentacles, 'rear arms trail too')
    for (const part of ['eyes', 'mouth', 'tongue', 'fins', 'highlight', 'shadow']) assert.deepEqual(trailed[part], base[part], part)
    // A ripple is a travelling wave: different phases give different arms, a full turn the same ones.
    const wave = phase => buildSketchScene(look, moved({ ripple: phase }), project)
    assert.notEqual(wave(0).body, base.body)
    assert.notEqual(wave(0).body, wave(1.5).body)
    assert.equal(wave(.4).body, wave(.4 + Math.PI * 2).body)
    assert.deepEqual(wave(2).eyes, base.eyes)
    for (let phase = 0; phase < 7; phase += .35) {
      const scene = buildSketchScene(look, moved({ trail: { x: 30, y: -16 }, ripple: phase }), project)
      assert.equal(armTips(scene.body).length, 4, `phase ${phase}`)
      assert.doesNotMatch(JSON.stringify(scene), /NaN|undefined|Infinity/)
    }
  }
  assert.deepEqual(neutral, saved)
  // The original skin simply ignores the extra pose data.
  const classic = createDefaultDefinition().appearance
  assert.deepEqual(buildMascotScene(classic, moved({ trail: { x: 30, y: 16 }, ripple: 2 })), buildMascotScene(classic, neutral))
})

test('the pointed top can lean back on its own while face, fins and arms stay put', () => {
  const { appearance, expressions } = sketchDefinition()
  const neutral = expressions.neutral.pose
  const leaning = lean => buildSketchScene(appearance, { ...neutral, body: { ...neutral.body, lean } }, project)
  const base = buildSketchScene(appearance, neutral, project)
  assert.deepEqual(leaning(0), base)
  const back = leaning(-12), before = outline(base.body), after = outline(back.body)
  const top = before.reduce((best, point, i) => point[1] < before[best][1] ? i : best, 0)
  assert.ok(after[top][0] - before[top][0] < -9, 'the very top follows almost fully')
  before.forEach((point, i) => { if (point[1] > -30) assert.deepEqual(after[i], point) })
  for (const part of ['eyes', 'mouth', 'tongue', 'fins', 'tentacles']) assert.deepEqual(back[part], base[part], part)
  assert.notEqual(back.highlight, base.highlight, 'the sheen stays on the leaning top')
})

test('an angry pose closes the mouth into a frown; ordinary expressions keep their mouths', () => {
  const definition = sketchDefinition(), { appearance, expressions } = definition
  // The game's poke reaction: eyes tilted 31° inwards, head raised rather than lowered.
  const angry = structuredClone(expressions.neutral.pose)
  Object.assign(angry.body, { pitch: 5, yaw: 6, roll: 3, squash: .03 })
  Object.assign(angry.eyes.left, { width: 1.18, height: 1.22, rotation: -31 })
  Object.assign(angry.eyes.right, { width: 1.18, height: 1.22, rotation: 31 })
  const cross = buildSketchScene(appearance, angry, project), calm = buildSketchScene(appearance, expressions.neutral.pose, project)
  assert.equal(cross.tongueOpacity, 0, 'no open, tongue-out smile')
  const corners = scene => { const points = outline(scene.mouth); return { corner: points[0][1], middle: points[6][1] } }
  assert.ok(corners(cross).corner > corners(cross).middle, 'corners turn down')
  assert.ok(corners(calm).corner < corners(calm).middle, 'the neutral smile is unchanged')
  assert.deepEqual(cross.eyes, buildSketchScene(appearance, { ...angry, mouth: undefined }, project).eyes)
  // Anger needs a strong tilt: every authored expression keeps exactly its old mouth.
  for (const [name, { pose }] of Object.entries(expressions)) {
    const tilt = pose.eyes.right.rotation - pose.eyes.left.rotation
    assert.ok(tilt <= 24, `${name} tilt ${tilt}`)
  }
})

test('pupils stay one round size while the eye whites narrow, widen and tilt around them', () => {
  const { appearance, expressions } = sketchDefinition()
  const size = path => {
    const points = outline(path), xs = points.map(([x]) => x), ys = points.map(([, y]) => y)
    return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)].map(value => Math.round(value * 10) / 10)
  }
  const sizes = new Set(), whites = new Set()
  for (const [name, { pose }] of Object.entries(expressions)) {
    for (const eye of buildSketchScene(appearance, pose, project).eyes) {
      const [width, height] = size(eye.pupil)
      assert.ok(Math.abs(width - height) < .5, `${name}: round, not ${width} × ${height}`)
      sizes.add(width)
      whites.add(size(eye.path).join('×'))
    }
  }
  assert.equal(sizes.size, 1, `one pupil size, not ${[...sizes]}`)
  assert.ok(whites.size > 5, 'the eye whites still change with the expression')
  // The white is still the pupil's clip, so a squinting eye hides part of it.
  const { svg } = createMascotSvg(svgDocument, appearance, expressions.skeptical.pose)
  assert.match(String(svg), /clip-path="url\(#squidly-sketch-\d+-eye-0\)"/)
})

test('brows are one even arc that rides above its eye and tilts only with the mood', () => {
  const { appearance, expressions } = sketchDefinition()
  const brow = (pose, i) => {
    const scene = buildSketchScene(appearance, pose, project), points = outline(scene.eyes[i].brow)
    const [outer, inner] = [points[0], points.at(-1)]
    const middle = points[6], chord = (outer[1] + inner[1]) / 2
    const eyeTop = Math.min(...outline(scene.eyes[i].path).map(([, y]) => y))
    return { tilt: outer[1] - inner[1], arch: chord - middle[1], gap: eyeTop - Math.max(...points.map(([, y]) => y)), span: Math.abs(inner[0] - outer[0]) }
  }
  for (const [name, { pose }] of Object.entries(expressions)) {
    for (const i of [0, 1]) {
      const { tilt, arch, gap, span } = brow(pose, i)
      // Same length and an upward arch for every expression: no wobble or S-bend.
      assert.ok(Math.abs(span - 30) < .01 && arch > 2, `${name}: span ${span}, arch ${arch}`)
      assert.ok(gap > 2, `${name}: brow ${gap} above the eye`)
      if (name !== 'sad') assert.ok(Math.abs(tilt) < .01, `${name} brow ${i} tilts ${tilt}`)
      else assert.ok(tilt > 4, 'sad lifts the inner end')
    }
  }
  // A narrowed eye lowers its brow; a wide one lifts it.
  const skeptical = expressions.skeptical.pose
  const eyes = buildSketchScene(appearance, skeptical, project).eyes
  const height = i => outline(eyes[i].brow)[0][1] - eyes[i].y
  assert.ok(height(0) > height(1), 'the squinting eye has the lower brow')
  const angry = structuredClone(expressions.neutral.pose)
  Object.assign(angry.eyes.left, { rotation: -31 }); Object.assign(angry.eyes.right, { rotation: 31 })
  for (const i of [0, 1]) assert.ok(brow(angry, i).tilt < -4, 'anger drops the inner ends')
})

test('the thinking hold keeps two open eyes, also when following a pointer near a corner', () => {
  const definition = sketchDefinition()
  for (const ms of [2600, 3100, 3800, 4400]) {
    const { pose } = sampleAnimation(definition, 'thinking', ms)
    for (const x of [-12, 0, 12]) for (const y of [-9, 0, 9]) {
      const { eyes } = buildSketchScene(definition.appearance, { ...pose, gaze: { x, y } }, project)
      assert.ok(Math.abs(eyes[0].y - eyes[1].y) < 5)
      for (const eye of eyes) {
        assert.equal(eye.opacity, 1)
        assert.ok(eye.height >= eye.width * .85)
        const radius = Math.min(eye.width, eye.height) / 2
        for (const [px, py] of outline(eye.pupil)) assert.ok(Math.hypot(px - eye.x, py - eye.y) < radius - 1)
      }
    }
  }
  const { pose } = sampleAnimation(definition, 'thinking', 3390)
  const blink = buildSketchScene(definition.appearance, pose, project)
  assert.ok(blink.eyes.every(eye => eye.lidOpacity === 1))
  const open = { ...pose, eyes: definition.expressions.skeptical.pose.eyes }
  assert.equal(blink.mouth, buildSketchScene(definition.appearance, open, project).mouth)
})
