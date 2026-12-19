import test from 'node:test'
import assert from 'node:assert/strict'
import { chapterTransitions, playShots, shotDisplayDuration } from '../src/cinematics.js'
import { soundFiles } from '../src/audio.js'
import { stat, readFile } from 'node:fs/promises'

test('each cinematic has distinct camera setups with real in-range audio cues', async () => {
  const css = await readFile(new URL('../src/cinematic.css', import.meta.url), 'utf8') + await readFile(new URL('../src/tide-gate.css', import.meta.url), 'utf8')
  for (const [chapter, transition] of Object.entries(chapterTransitions)) {
    assert.equal(transition.shots.length, 5)
    assert.equal(new Set(transition.shots.map(shot => shot.scene)).size, transition.shots.length)
    for (const shot of transition.shots) {
      assert.ok(css.includes(`[data-scene="${shot.scene}"]`))
      assert.ok(shot.duration >= 3000, 'captions remain readable even with reduced motion')
      let previous = 0
      for (const cue of shot.cues) {
        assert.ok(cue.at >= previous && cue.at < shot.duration)
        assert.ok(soundFiles[cue.sound])
        previous = cue.at
      }
    }
  }
  const plate = await stat(new URL('../public/cutscene-tunnel.webp', import.meta.url))
  assert.ok(plate.size > 10000 && plate.size < 500000)
  for (const name of ['home-reef', 'cutscene-opening-ocean', 'cutscene-bend', 'cutscene-garden-passage', 'cutscene-kelp-canopy']) {
    assert.ok((await stat(new URL(`../public/${name}.webp`, import.meta.url))).size < 180000)
    assert.ok(css.includes(`../public/${name}.webp`))
  }
  assert.doesNotMatch(css, /data-scene="transition-glimmer"\]\s*\.cutscene-tunnel-background/)
  assert.doesNotMatch(css, /data-scene="garden-passage"\]\s*\.cutscene-tunnel-background/)
  assert.doesNotMatch(css, /filter: brightness\(1\.15\)/)
})

test('shot soundtrack and visual beats run on one timeline', async () => {
  let clock = 0
  const events = []
  const shots = chapterTransitions.chapter3.shots
  const result = await playShots(shots, {
    isCurrent: () => true,
    show: shot => events.push([clock, shot.scene]),
    sound: name => events.push([clock, name]),
    wait: async ms => { clock += ms },
  })
  assert.equal(result, true)
  assert.deepEqual(events.slice(0, 4), [[0, 'garden-gate'], [350, 'rock'], [1400, 'swim'], [shotDisplayDuration(shots[0]), 'garden-passage']])
  assert.equal(clock, shots.reduce((sum, shot) => sum + shotDisplayDuration(shot), 0))
})

test('captioned shots remain long enough to read without stretching title-only beats', () => {
  assert.ok(shotDisplayDuration(chapterTransitions.chapter2.shots[0]) >= 5500)
  assert.equal(shotDisplayDuration(chapterTransitions.chapter2.shots.at(-1)), chapterTransitions.chapter2.shots.at(-1).duration)
})

test('skip/reset at any timed wait cannot leave a late sound or scene change', async () => {
  for (const { shots } of Object.values(chapterTransitions)) {
  const waitsInSequence = shots.reduce((total, shot) => total + shot.cues.length + 1, 0)
  for (let cancelAt = 1; cancelAt <= waitsInSequence; cancelAt++) {
    let current = true, waits = 0, late = 0
    const result = await playShots(shots, {
      isCurrent: () => current,
      show: () => { if (!current) late++ },
      sound: () => { if (!current) late++ },
      wait: async () => { if (++waits === cancelAt) current = false },
    })
    assert.equal(result, false)
    assert.equal(late, 0)
  }
  }
})
