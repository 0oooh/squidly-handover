import test from 'node:test'
import assert from 'node:assert/strict'
import { messageText } from '../src/message-text.js'
import { cards, challenges } from '../src/chapter-data.js'

test('authored messages have readable speech without changing labels', () => {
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
    'First, we went into the cave. Next, we met Crab. Then, we found the compass. After that, we opened the gate. Finally, we came home.',
    'Squidly helps Crab.', 'Squidly is home and happy.',
  ]
  assert.deepEqual(challenges.filter(challenge => challenge.target).map(challenge => messageText(challenge.target, challenge)), expected)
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

test('the journey is told as chosen: one sentence for each memory, in its place, right or wrong', () => {
  const route = challenges.find(challenge => challenge.id === 'story-route')
  const tell = message => messageText(message, route)
  assert.equal(tell([null, null, null, null, null]), '')
  assert.equal(tell(['cave', null, null, null, null]), 'First, we went into the cave.')
  assert.equal(tell(['home', null, 'anchor', null, null]), 'First, we came home. Then, we took the anchor.')
  assert.equal(tell([null, null, null, null, 'current']), 'Finally, the current swept us away.')
  // Every card that can be chosen can be told.
  assert.deepEqual(new Set(Object.keys(route.tells)), new Set(route.cardIds))
})

test('empty and partial messages do not insert missing words', () => {
  assert.equal(messageText([]), '')
  assert.equal(messageText([null, null]), '')
  assert.equal(messageText(['go', null]), 'go')
  assert.equal(messageText(['go', null, 'cave']), 'go cave')
})
