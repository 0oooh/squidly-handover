import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chapters, challenges, cutscenes } from '../src/chapter-data.js'
import { journeySnapshot } from '../src/journey-data.js'
import { retryLine } from '../src/character-reactions.js'
import { clinicalNotesHTML, clinicalNote } from '../src/clinical-notes.js'
import { createChapterState, placeCard, checkMessage, advanceChallenge } from '../src/game.js'

test('every map step describes a practice opportunity, not a fallback answer hint', () => {
  const map = journeySnapshot(0, 0)
  for (const [index, chapter] of chapters.entries()) for (const [step, task] of chapter.challenges.entries()) {
    assert.ok(task.milestone && task.practice, task.id)
    assert.notEqual(task.practice, task.hint, task.id)
    assert.equal(map.stops[index].milestones[step].title, task.milestone)
    assert.equal(map.stops[index].milestones[step].practice, task.practice)
  }
})

test('context comes before a model and repeated mistakes get concrete support', () => {
  for (const task of challenges.filter(task => task.target && [1, 2, 3].includes(task.chapterIndex))) {
    assert.ok(task.retry.cue && task.retry.hint, task.id)
    const wrong = [...task.target]
    wrong[0] = task.cardIds.find(id => !task.target.includes(id))
    assert.notEqual(retryLine(task, wrong, 1), retryLine(task, wrong, 2), task.id)
    assert.equal(retryLine(task, wrong, 2), task.retry.hint)
  }
  const task = challenges.find(task => task.id === 'plan-tide-crossing')
  assert.doesNotMatch(task.hint, /First open|Then go/i)
  assert.doesNotMatch(cutscenes['tide-plan'][0].text, /First open|then go through/i)
  assert.match(retryLine(task, ['first', 'go', 'then', 'open', 'gate']), /cannot pass/)
  assert.match(clinicalNote(3).limit, /retry hints can supply/)
})

test('all 20 messages finish in sequence on compact seven-card task boards, with 4 mini-games between them', () => {
  let state = createChapterState(), completed = 0, games = 0
  while (state) {
    const task = challenges[state.challengeIndex]
    if (task.game) games++
    else {
      assert.deepEqual(state.cardIds, task.cardIds)
      assert.equal(state.cardIds.length, 7)
      task.target.forEach((card, i) => { state = placeCard(state, card, i) })
      assert.equal(checkMessage(state).correct, true, task.id)
      completed++
    }
    state = advanceChallenge(state)
  }
  assert.deepEqual([completed, games], [20, 4])
})

test('guide leads with two short essentials, keeping support, limits and sources folded', () => {
  for (const task of challenges) {
    const html = clinicalNotesHTML(task.chapterIndex, task.id)
    const initial = html.split('<details>')[0]
    assert.equal((initial.match(/<dt>/g) ?? []).length, 2)
    assert.match(initial, /What to practise/)
    assert.match(initial, /Why this activity/)
    assert.match(initial, /not a validated treatment or assessment/)
    assert.ok(initial.replace(/<[^>]*>/g, ' ').trim().split(/\s+/).length < 100, task.id)
    assert.doesNotMatch(initial, /Adult support|What to observe|Sources checked/)
    assert.match(html, /<summary>Supporting this activity<\/summary>/)
    assert.ok(html.includes(clinicalNote(task.chapterIndex, task.id).limit))
    assert.doesNotMatch(html, /<details open/)
  }
})

test('map renders the canonical task title instead of an old decorative label', async () => {
  const source = await readFile(new URL('../src/journey-path.js', import.meta.url), 'utf8')
  assert.match(source, /const title = step.title/)
})
