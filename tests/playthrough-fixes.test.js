import test from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { cards, challenges, chapters, cutscenes, cardTypes } from '../src/chapter-data.js'
import { dialoguePlacement } from '../src/dialogue-anchor.js'
import { slotHint, attachMessageHint } from '../src/message-hint.js'
import { messageText } from '../src/message-text.js'

test('a hint says what the missing word means, in its category colour, without giving away a word on the board', () => {
  const said = new Map()
  for (const challenge of challenges.filter(task => task.target)) {
    const names = challenge.cardIds.flatMap(id => cards[id].label.toLowerCase().split(' '))
    challenge.target.forEach((id, index) => {
      const { clue, colour } = slotHint(challenge, index)
      assert.equal(colour, cardTypes[cards[id].type].colour)
      assert.ok(clue.length > 8 && clue.length <= 26, `${id}: ${clue}`)
      const given = clue.toLowerCase().match(/[a-z]+/g).filter(word => names.includes(word) && !['into', 'on', 'and', 'is', 'for', 'then'].includes(word))
      assert.deepEqual(given, [], `${challenge.id} ${id}: ${clue}`)
      assert.ok(!clue.toLowerCase().split(/[^a-z]+/).includes(id), `${id}: ${clue}`)
      said.set(clue, id)
    })
    // Two places of one message never share a clue.
    assert.equal(new Set(challenge.target.map((_, index) => slotHint(challenge, index).clue)).size, challenge.target.length)
  }
  assert.equal(said.size, 34, 'one clue for every word that is an answer somewhere')
})

test('the hint follows the order the player has started, where more than one is right', () => {
  const route = challenges.find(challenge => challenge.id === 'story-route')
  const compass = slotHint(route, 2).clue, gate = slotHint(route, 3).clue
  assert.notEqual(compass, gate)
  assert.equal(slotHint(route, 3, ['cave', 'crab', 'gate', null, null]).clue, compass)
  assert.equal(slotHint(route, 2, ['cave', 'compass', null, null, null]).clue, slotHint(route, 1).clue)
})

test('hint toggles, persists through card edits, resets for a task/restart and cannot be used during action', () => {
  const messages = challenges.filter(task => task.target)
  let click, challenge = messages[0], editable = true, renders = 0
  const button = { setAttribute(k, v) { this[k] = v }, addEventListener(_, fn) { click = fn } }
  const controller = attachMessageHint({ button, getChallenge: () => challenge, getMessage: () => [], canEdit: () => editable, render: () => renders++ })
  const slot = () => ({ labels: [], colours: [], classes: [], dataset: {}, classList: { add(v) { this.values = [v] } },
    style: { setProperty(k, v) { this[k] = v } }, setAttribute(k, v) { this[k] = v },
    label: {}, querySelector() { return this.label } })
  controller.sync(); assert.equal(button['aria-pressed'], 'false')
  click(); assert.equal(button['aria-pressed'], 'true')
  const hinted = slot(); controller.apply(hinted, 0, false)
  assert.equal(hinted.style['--hint-colour'], cardTypes.action.colour)
  assert.equal(hinted.label.textContent, 'Take it with you')
  assert.equal(hinted['aria-label'], 'Message slot 1. Hint: Take it with you.')
  const filled = slot(); controller.apply(filled, 0, true)
  assert.equal(filled.style['--hint-colour'], undefined)
  controller.sync(); assert.equal(button['aria-pressed'], 'true')
  editable = false; controller.sync(); click()
  assert.equal(renders, 1); assert.equal(button.disabled, true)
  editable = true; click(); assert.equal(button['aria-pressed'], 'false')
  click(); challenge = messages[1]; controller.sync()
  assert.equal(button['aria-pressed'], 'false')
  click(); controller.reset(); assert.equal(button['aria-pressed'], 'false')
})

test('speech tail points at the speaker rather than a fixed screen position', () => {
  const bubble = { width: 400, height: 190 }
  for (const x of [50, 460, 1040]) {
    const body = { left: x, top: 490, width: 160, height: 110 }
    const result = dialoguePlacement(body, bubble, { width: 1280, height: 900 })
    assert.ok(result.left >= 18 && result.left + bubble.width <= 1262)
    const tipFraction = { left: .015, right: .985, center: .445 }[result.tail]
    assert.ok(Math.abs(result.left + bubble.width * tipFraction - (body.left + body.width / 2)) < .01)
    assert.ok(result.top + bubble.height * 1.14 < body.top)
  }
})

test('Crab body uses geometric clipping, not a scene-sensitive luminance mask', async () => {
  const rig = await readFile(new URL('../src/crab-rig.js', import.meta.url), 'utf8')
  assert.match(rig, /data-part="body" clip-path="url\(#crab-body-clip\)"/)
  assert.match(rig, /clip-rule="evenodd"/)
  assert.doesNotMatch(rig, /<mask|mask="/)
})

test('gate opens before the departure and speakers remain present until the cinematic', async () => {
  const css = await readFile(new URL('../src/tide-gate.css', import.meta.url), 'utf8')
  assert.doesNotMatch(css, /chapter4-(?:crossed|homeward)"\] \.mascot\s*\{[^}]*opacity:\s*0/)
  assert.doesNotMatch(css, /chapter4-crossed"\] \.crab-npc\s*\{/)
  assert.match(css, /home-departure"\] \.mascot[^}]*home-gate-departure/)
  assert.match(css, /home-departure"\] \.crab-npc[^}]*crab-walk-through/)
  assert.doesNotMatch(cutscenes['tide-crossed'][0].text, /swam|crossed/)
  assert.match(cutscenes['crab-thanks'][0].text, /way home is open/)
})

test('recall background plates dissolve, with a reduced-motion override', async () => {
  const css = await readFile(new URL('../src/tide-gate.css', import.meta.url), 'utf8')
  assert.match(css, /\.home-reef-background, \.opening-ocean-background \{ transition: opacity 900ms ease; \}/)
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]*chapter5-[\s\S]*transition: none/)
})

test('journey selects familiar AAC cues without a visually distinct answer set; ending remains a sentence', () => {
  const route = challenges.find(challenge => challenge.id === 'story-route')
  assert.equal(route.target.length, 5)
  assert.deepEqual(route.target, ['cave', 'crab', 'compass', 'gate', 'home'])
  assert.ok(chapters[4].board.every(id => !cards[id].story))
  assert.ok(route.target.every(id => chapters.slice(0, 4).some(chapter => chapter.board.includes(id))), 'use previously encountered symbols')
  assert.notDeepEqual(chapters[4].board.filter(id => route.target.includes(id)), route.target)
  assert.ok(chapters[4].board.length > route.target.length)
  assert.equal(route.hint, 'Choose five memories in order, from the cave to home.')
  assert.doesNotMatch(route.hint + route.retry.hint + cutscenes['story-route'][0].text, /all five scene cards|Cave, ask Crab|five events/)
  const ending = challenges.find(challenge => challenge.id === 'story-ending')
  assert.equal(ending.target.map(id => cards[id].label).join(' '), 'SQUIDLY IS HOME AND HAPPY')
  assert.equal(messageText(ending.target), 'Squidly is home and happy.')
  assert.match(messageText([...route.target].reverse(), route), /^First, we came home\. .* Finally, we went into the cave\.$/, 'reading must preserve a wrong order')
})

test('a correct message hides the whole board while Squidly reacts, in every scene', async () => {
  const sheets = await Promise.all(['../styles.css', '../src/gate-reveal.css', '../src/tide-gate.css', '../src/aac-board.css', '../ui-preview.css']
    .map(path => readFile(new URL(path, import.meta.url), 'utf8')))
  const rules = sheets.flatMap(css => [...css.matchAll(/([^{}]*data-phase="action"[^{}]*\.message-hud[^{}]*)\{([^}]*)\}/g)])
  assert.ok(rules.length >= 1)
  for (const [, selector, body] of rules) {
    const opacity = body.match(/opacity:\s*([\d.]+)/)?.[1]
    if (opacity !== undefined) assert.equal(Number(opacity), 0, `${selector.trim()} leaves the board showing`)
  }
  assert.match(sheets[0], /\.game\[data-phase="action"\] \.message-hud \{[^}]*pointer-events: none;[^}]*opacity: 0;/)
})

test('jumping to a step from the map closes the cutscene it interrupted', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  const lesson = main.slice(main.indexOf('const startLessonFromMap'), main.indexOf('attachJourneyMap('))
  const opening = lesson.indexOf('startChapterFromMap(challenge.chapterIndex)')
  assert.ok(opening > 0, 'a chapter\'s first step still plays its opening cinematic, which already hides dialogue')
  for (const step of ['hideDialogue()', 'elements.skipButton.hidden = true', 'elements.cinematic.hidden = true']) {
    assert.ok(lesson.indexOf(step) > opening && lesson.indexOf(step) < lesson.indexOf('startChallenge()'), step)
  }
  const cinematic = main.slice(main.indexOf('const playChapterCinematic'), main.indexOf('const playChapterTransition'))
  assert.match(cinematic, /hideDialogue\(\)/)
})

test('the game writes no middle dot, on screen or in its code', async () => {
  const root = new URL('../', import.meta.url)
  const written = name => /\.(html|css|js|mjs|py|md|svg)$/.test(name)
  const names = [
    ...(await readdir(root)).filter(name => written(name) && name !== 'README.md'),
    ...(await readdir(new URL('src/', root), { recursive: true })).filter(written).map(name => `src/${name}`),
    ...(await readdir(new URL('scripts/', root))).filter(written).map(name => `scripts/${name}`),
    'public/audio/CREDITS.md',
  ]
  assert.ok(names.includes('src/journey-map.js') && names.includes('ui-preview-controls.js'))
  for (const name of names) assert.ok(!(await readFile(new URL(name, root), 'utf8')).includes('\u00b7'), `${name} has a middle dot`)
})
