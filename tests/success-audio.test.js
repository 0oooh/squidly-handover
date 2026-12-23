import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { challenges } from '../src/chapter-data.js'
import { playRockAction } from '../src/rock-action.js'
import { playPropAction } from '../src/prop-actions.js'

// Execute the actual submit handler with deterministic DOM/audio/time adapters.
// A mini-game task is finished by completeMinigame, a message by submitMessage.
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
const submit = main.slice(main.indexOf('const submitMessage ='), main.indexOf('const showChapterComplete ='))
const run = async (index, { reset = false, reduced = false, correct = true } = {}) => {
  let time = 0
  const sounds = [], transitions = [], left = [], music = []
  const context = {
    publish() {}, busy: false, state: { challengeIndex: index, message: [], attempts: 1 }, cinematicRun: 0,
    reducedMotion: reduced, challenges, feedbackLine: '',
    playRockAction, playPropAction, hideDialogue() {},
    speech: { cancel() {} }, jelly: { cancel() {} }, clearReactions() {},
    gameFocus: { move() {} },
    messageTools: { sync() {} },
    messageHint: { sync() {} },
    chapterGoals: { check() {} },
    messageIsFull: () => true, checkMessage: state => ({ correct, state, wrongIndices: [] }),
    renderChallenge() {}, retryLine: () => 'Try again', showRetry() {},
    elements: { game: { dataset: {} }, doButton: {}, grid: { querySelectorAll: () => [] }, status: {} },
    setScene() {}, showActionDialogue() {}, hideActionDialogue() {}, mascot: { play() {} },
    audio: { play: sound => sounds.push([time, sound]), setMusic: mode => music.push(mode) },
    wait: async duration => { time += duration; if (reset) context.cinematicRun++ },
    advanceChallenge: () => null,
    startCutscene: name => transitions.push(name), playChapterTransition: () => transitions.push('chapter-transition'),
    minigames: { stop() { left.push(time) } },
  }
  await runInNewContext(`${submit}\n${challenges[index].game ? `completeMinigame(challenges[${index}])` : 'submitMessage()'}`, context)
  return { sounds, music, transitions, time, left, phase: context.elements.game.dataset.phase }
}
const firstMessage = challenges.findIndex(task => task.target)

test('every correct message and finished mini-game plays the same confirmation exactly once', async () => {
  for (let i = 0; i < challenges.length; i++) {
    const { sounds, time } = await run(i)
    assert.deepEqual(sounds[0], [0, 'success'], challenges[i].id)
    assert.equal(sounds.filter(([, name]) => name === 'success').length, 1)
    assert.equal(time, ({ 'move-rock': 6750, 'plan-tide-crossing': 3550, 'open-echo-gate': 5000, 'get-compass': 6300 })[challenges[i].id] ?? 1800)
  }
})

test('Chapter 1 keeps its action effects after the chime; reduced motion also leaves time for them', async () => {
  const expected = { 'find-cave': 'swim', 'get-light': 'light', 'move-rock': 'rock', 'enter-cave': 'swim' }
  for (let i = 0; i < challenges.length; i++) if (expected[challenges[i].id]) {
    for (const reduced of [false, true]) {
      const { sounds, time } = await run(i, { reduced })
      if (challenges[i].id === 'move-rock' && !reduced) {
        assert.deepEqual(sounds, [[0, 'success'], [550, 'swim'], [2750, 'rock']])
        assert.equal(time, 6750)
        continue
      }
      assert.deepEqual(sounds, [[0, 'success'], [550, expected[challenges[i].id]]])
      assert.equal(time, reduced ? 850 : 1800)
    }
  }
})

test('reset during confirmation cannot leak the delayed effect or change scenes', async () => {
  // Both the opening mini-game and the first message have a delayed effect to cancel.
  for (const index of [0, firstMessage]) {
    const { sounds, transitions, left } = await run(index, { reset: true })
    assert.deepEqual(sounds, [[0, 'success']])
    assert.deepEqual(transitions, [])
    assert.deepEqual(left, challenges[index].game ? [0] : [], 'a finished mini-game is taken down before anything else')
  }
})

test('incorrect messages still play only retry, never the confirmation', async () => {
  const { sounds } = await run(firstMessage, { correct: false })
  assert.deepEqual(sounds, [[0, 'retry']])
})

test('a finished mini-game is taken down, plays its success scene, then continues to the next scene a message would', async () => {
  const games = challenges.filter(task => task.game)
  assert.equal(games.length, 4)
  for (const task of games) {
    const { transitions, music, left, phase, time } = await run(challenges.indexOf(task))
    assert.deepEqual(music, ['game'], 'return to the underwater score after the mini-game')
    assert.deepEqual(transitions, [task.nextCutscene], task.id)
    assert.deepEqual(left, [0], 'the game is taken down once, before the success scene')
    assert.equal(phase, 'action')
    assert.equal(time, task.id === 'open-echo-gate' ? 5000 : 1800)
  }
})

test('solving the lock makes the gate rumble and roll open; reduced motion keeps only its sound', async () => {
  const gate = challenges.findIndex(task => task.id === 'open-echo-gate')
  assert.deepEqual((await run(gate)).sounds, [[0, 'success'], [550, 'gate-rumble']])
  const still = await run(gate, { reduced: true })
  assert.deepEqual(still.sounds, [[0, 'success'], [550, 'gate-rumble']])
  assert.equal(still.time, 850)
})
