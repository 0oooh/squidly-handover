import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'

const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
const handler = main.slice(main.indexOf('const advanceCutsceneBeat ='), main.indexOf('const startCutscene ='))

test('closing an object remark preserves each chapter message and restores any retry hint', () => {
  for (const chapterIndex of [0, 1, 2]) for (const retry of [false, true]) {
    const events = []
    const objectButton = { id: 'object' }, continueButton = { id: 'continue' }
    const state = { chapterIndex, message: ['get', null], attempts: 2 }
    const before = JSON.stringify(state)
    const context = {
      busy: false, reactionKind: 'inspect', feedbackLine: retry ? 'Try a different action.' : '',
      inspectedObject: objectButton, state,
      elements: { continueButton },
      showRetry: () => events.push('retry'), hideDialogue: () => events.push('hide'),
      mascot: { play: animation => events.push(animation) },
      gameFocus: { move: target => events.push(target) },
      finishCutscene: () => { throw new Error('Inspection must not advance the story') },
    }
    runInNewContext(`${handler}\nadvanceCutsceneBeat()`, context)
    assert.equal(JSON.stringify(state), before)
    assert.equal(context.inspectedObject, null)
    assert.deepEqual(events, retry ? ['retry', 'thinking', continueButton] : ['hide', 'listening', objectButton])
  }
})

test('a busy action cannot be dismissed by the exploration close handler', () => {
  const context = { busy: true, reactionKind: 'inspect' }
  runInNewContext(`${handler}\nadvanceCutsceneBeat()`, context)
  assert.equal(context.reactionKind, 'inspect')
})
