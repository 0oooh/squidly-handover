import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { slotRole, roleNames } from '../src/slot-roles.js'
import { challenges } from '../src/chapter-data.js'

const roles = words => words.split(' ').map((_, index, target) => slotRole({ target }, index))

test('empty message slots name the job of each word, in plain words', () => {
  assert.deepEqual(roles('go into cave'), ['Action', 'Where', 'Thing'])
  assert.deepEqual(roles('ask crab for help'), ['Action', 'Who', 'Glue', 'Thing'])
  assert.deepEqual(roles('help crab'), ['Action', 'Who'], 'help is an action when it starts the message')
  assert.deepEqual(roles('first open gate then go'), ['When', 'Action', 'Thing', 'When', 'Action'])
  assert.deepEqual(roles('crab sad because gate closed'), ['Who', 'Feeling', 'Glue', 'Thing', 'Describe'])
  assert.deepEqual(roles('no anchor'), ['Answer', 'Thing'])
  for (const task of challenges.filter(task => task.target && !task.steps)) {
    task.target.forEach((id, index) => assert.ok(roleNames.includes(slotRole(task, index)), `${task.id}: ${id}`))
  }
})

test('where memories are put in order, the places are named by the order instead', () => {
  const route = challenges.find(task => task.id === 'story-route')
  assert.deepEqual(route.target.map((_, index) => slotRole(route, index)), ['First', 'Next', 'Then', 'After that', 'Finally'])
  assert.deepEqual(challenges.filter(task => task.steps), [route])
})

test('the board shows the role where the slot number used to be', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(main, /<span class="empty-role">\$\{role\}<\/span>/)
  assert.doesNotMatch(main, /empty-number/)
  for (const file of ['../styles.css', '../ui-preview.css', '../src/aac-board.css']) {
    assert.doesNotMatch(await readFile(new URL(file, import.meta.url), 'utf8'), /empty-number/, file)
  }
})
