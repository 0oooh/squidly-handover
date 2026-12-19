import test from 'node:test'
import assert from 'node:assert/strict'
import { messageText } from '../src/message-text.js'
import { cards, challenges } from '../src/chapter-data.js'

test('authored messages have readable speech; ordered recall cues stay literal without changing labels', () => {
  const before = structuredClone(cards)
  const expected = [
    'Squidly gets the light.', 'Squidly moves the rock away.',
    'Squidly goes into the cave.', 'Squidly asks the crab for help.',
    'Squidly does not want the anchor.', 'Squidly wants the light.',
    'Squidly touches the sound shell.',
    'Squidly gets the compass.', 'Squidly uses the compass.',
    'Squidly puts the compass on the rock.',
    'Crab is sad because the gate is closed.', 'Squidly helps Crab.',
    'First, Squidly opens the gate. Then Squidly goes through.', 'Squidly goes home.',
    'Squidly lived on the home reef.', 'A current swept Squidly away.', 'Squidly felt sad.',
    'cave crab compass gate home',
    'Squidly helps Crab.', 'Squidly is home and happy.',
  ]
  assert.deepEqual(challenges.filter(challenge => challenge.target).map(challenge => messageText(challenge.target)), expected)
  assert.deepEqual(cards, before)
})

test('wrong choices remain wrong rather than being rewritten into the target answer', () => {
  assert.equal(messageText(['get', 'anchor']), 'Squidly gets the anchor.')
  assert.equal(messageText(['go', 'open-water']), 'Squidly goes to open water.')
  assert.equal(messageText(['move', 'light', 'away']), 'Squidly moves the light away.')
  assert.equal(messageText(['cave', 'go']), 'cave go')
  assert.equal(messageText(['go', 'go']), 'go go')
  assert.equal(messageText(['no', 'shell']), 'Squidly does not want the sound shell.')
})

test('empty and partial messages do not insert missing words', () => {
  assert.equal(messageText([]), '')
  assert.equal(messageText([null, null]), '')
  assert.equal(messageText(['go', null]), 'go')
  assert.equal(messageText(['go', null, 'cave']), 'go cave')
})
