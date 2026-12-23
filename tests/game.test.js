import test from 'node:test'
import assert from 'node:assert/strict'
import { addCard, advanceChallenge, checkMessage, createChapterState, messageIsFull, placeCard, removeCard } from '../src/game.js'
import { cards, cardTypes, chapters, challenges, cutscenes } from '../src/chapter-data.js'

const fixedRandom = () => 0.5

// Chapter 1 opens with a mini-game, so "get light" is the first message.
const getLight = challenges.findIndex(task => task.id === 'get-light')

test('five continuous chapters keep all seven communication themes around four mini-games', () => {
  assert.equal(chapters.length, 5)
  assert.deepEqual(chapters.map(chapter => chapter.number), [1, 2, 3, 4, 5])
  const hasMessage = (chapter, words) => chapters[chapter].challenges.some(task =>
    task.target?.join(' ') === words)
  assert.ok(hasMessage(0, 'go into cave'), 'route choice')
  assert.ok(hasMessage(0, 'get light'), 'action and object')
  assert.ok(hasMessage(1, 'want light'), 'request')
  assert.ok(hasMessage(1, 'no anchor'), 'rejection')
  assert.deepEqual(challenges.filter(task => task.game).map(task => [task.chapterIndex + 1, task.chapterStep + 1, task.game]),
    [[1, 1, 'cave'], [2, 4, 'pipes'], [3, 2, 'pairs'], [4, 4, 'maze']])
  assert.ok(hasMessage(2, 'put compass on rock'), 'spatial instruction')
  assert.ok(hasMessage(3, 'first open gate then go'), 'dependent action sequence')
  assert.ok(hasMessage(3, 'crab sad because gate closed'), 'feeling and cause')
  assert.ok(hasMessage(3, 'help crab'), 'respond to the problem')
  assert.ok(hasMessage(4, 'current away'), 'recall the problem')
  assert.ok(hasMessage(4, 'squidly sad'), 'recall the feeling')
  assert.ok(hasMessage(4, 'help crab'), 'recall the action')
  assert.equal(chapters[4].challenges.at(-1).nextCutscene, 'journey-retelling')
})

test('chapter one has four named look-and-choose milestones with a visible clue', () => {
  assert.equal(chapters[0].practiceFocus, 'Look & Choose')
  assert.deepEqual(chapters[0].challenges.map(task => task.milestone), ['Find shelter', 'Find a light', 'Clear the way', 'Go inside'])
  chapters[0].challenges.forEach(task => assert.ok(task.hint.length > 20))
})

test('the lock on the gate, and the light it needs, are set up before the player must open it', () => {
  // Squidly's own light is gone by Chapter 2, so asking Crab for one makes sense.
  assert.match(cutscenes['chapter2-opening'].map(beat => beat.text).join(' '), /my light went out/i)
  assert.match(cutscenes['right-tool'][0].text, /puzzle of pipes.*light/i)
  assert.match(cutscenes['at-gate'][0].text, /light.*lock/i)
  assert.equal(chapters[1].challenges.at(-1).game, 'pipes', 'the lock is the last step of the chapter')
})

test('chapter boards group word categories from left to right', () => {
  const order = ['core', 'action', 'relation', 'place', 'object']
  for (const chapter of chapters) {
    const ranks = chapter.board.map(id => order.indexOf(cards[id].type))
    chapter.board.forEach(id => {
      assert.ok(cardTypes[cards[id].type]?.label)
      assert.match(cardTypes[cards[id].type]?.colour, /^#[0-9a-f]{6}$/i)
    })
    assert.ok(ranks.every(rank => rank >= 0))
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b))
  }
  for (const id of ['stop', 'wait', 'want']) assert.equal(cards[id].type, 'action')
  for (const id of ['for', 'on', 'into', 'under', 'away']) assert.equal(cards[id].type, 'relation')
})

test('chapter vocabulary is complete; each message task shows seven ordered choices including all answers and distractors', () => {
  // Answers of the four tasks that became mini-games stay on the board as distractors.
  // The anchor of Chapter 5 is a memory of something that never happened.
  const distractorOnly = [[], ['no', 'anchor'], ['open'], ['happy'], ['anchor']]
  chapters.forEach((chapter, chapterIndex) => {
    const used = new Set([...chapter.challenges.flatMap(challenge => challenge.target ?? []), ...distractorOnly[chapterIndex]])
    assert.deepEqual(new Set(chapter.board), used)
    assert.equal(chapter.board.length, used.size)
    chapter.board.forEach(id => assert.ok(cards[id], id))
    distractorOnly[chapterIndex].forEach(id => assert.ok(chapter.challenges.some(challenge => challenge.cardIds?.includes(id)), `${id} is still shown`))
    challenges.forEach((challenge, index) => {
      if (challenge.chapterIndex !== chapterIndex || !challenge.target) return
      const state = createChapterState(index)
      assert.equal(state.cardIds.length, 7, challenge.id)
      assert.equal(new Set(state.cardIds).size, 7)
      assert.deepEqual(state.cardIds, chapter.board.filter(id => state.cardIds.includes(id)), 'retain category order, never answer order')
      challenge.target.forEach(id => assert.ok(state.cardIds.includes(id), id))
      assert.ok(state.cardIds.filter(id => !challenge.target.includes(id)).length >= 2)
    })
  })
})

test('the journey is right in every order it really happened, and checked against the closest one', () => {
  const index = challenges.findIndex(challenge => challenge.id === 'story-route')
  const check = message => checkMessage({ ...createChapterState(index), message })
  for (const order of ['cave crab compass gate home', 'cave crab gate compass home', 'cave compass crab gate home']) assert.equal(check(order.split(' ')).correct, true, order)
  for (const order of ['cave gate crab compass home', 'crab cave compass gate home', 'cave crab compass home gate', 'current cave crab compass home', 'cave crab anchor gate home']) assert.equal(check(order.split(' ')).correct, false, order)
  // Only the two swapped cards are marked, whichever true order the rest follows.
  assert.deepEqual(check(['crab', 'cave', 'compass', 'gate', 'home']).wrongIndices, [0, 1])
  assert.deepEqual(check(['crab', 'cave', 'gate', 'compass', 'home']).wrongIndices, [0, 1])
  assert.deepEqual(check(['cave', 'crab', 'anchor', 'gate', 'home']).wrongIndices, [2])
})

test('authored task boards survive selection, retries, advancement and replay without reshuffling', () => {
  for (let index = 0; index < challenges.length - 1; index++) {
    if (!challenges[index].target) continue
    const start = createChapterState(index)
    let filled = start
    for (const id of challenges[index].target) filled = addCard(filled, id)
    const next = advanceChallenge(filled)
    assert.deepEqual(filled.cardIds, start.cardIds)
    assert.deepEqual(checkMessage(filled).state.cardIds, start.cardIds)
    // A mini-game comes next with no cards at all.
    const following = challenges[index + 1].cardIds ?? []
    assert.deepEqual(next.cardIds, following)
    assert.deepEqual(createChapterState(index).cardIds, start.cardIds)
    next.cardIds.pop()
    assert.equal(createChapterState(index + 1).cardIds.length, following.length, 'state must not mutate the authored task board')
  }
})

test('advancing after Chapter 1 enters the first challenge of Chapter 2', () => {
  const chapterOneLastIndex = chapters[0].challenges.length - 1
  const next = advanceChallenge(createChapterState(chapterOneLastIndex, fixedRandom), fixedRandom)
  assert.equal(challenges[next.challengeIndex].chapterIndex, 1)
  assert.equal(challenges[next.challengeIndex].chapterStep, 0)
})

test('advancing after Chapter 2 enters the first challenge of Chapter 3', () => {
  const chapterTwoLastIndex = chapters[0].challenges.length + chapters[1].challenges.length - 1
  const next = advanceChallenge(createChapterState(chapterTwoLastIndex, fixedRandom), fixedRandom)
  assert.equal(challenges[next.challengeIndex].chapterIndex, 2)
  assert.equal(challenges[next.challengeIndex].chapterStep, 0)
})

test('cards build a multi-word message in selection order', () => {
  let state = createChapterState(getLight, fixedRandom)
  state = addCard(state, 'get')
  state = addCard(state, 'light')
  assert.deepEqual(state.message, ['get', 'light'])
  assert.equal(messageIsFull(state), true)
})

test('a selected card can be removed and replaced', () => {
  let state = createChapterState(getLight, fixedRandom)
  state = addCard(state, 'move')
  state = removeCard(state, 0)
  state = addCard(state, 'get')
  assert.deepEqual(state.message, ['get', null])
})

test('a card can be dropped into a specific message slot', () => {
  let state = createChapterState(getLight, fixedRandom)
  state = placeCard(state, 'light', 1)
  state = placeCard(state, 'get', 0)
  assert.deepEqual(state.message, ['get', 'light'])
  assert.equal(messageIsFull(state), true)
})

test('dragging a filled card swaps it with the target slot', () => {
  let state = createChapterState(getLight, fixedRandom)
  state = placeCard(state, 'light', 0)
  state = placeCard(state, 'get', 1)
  state = placeCard(state, 'get', 0)
  assert.deepEqual(state.message, ['get', 'light'])
})

test('a mini-game task has no cards and no message, and never passes as one', () => {
  const state = createChapterState(0, fixedRandom)
  assert.equal(challenges[0].game, 'cave')
  assert.deepEqual([state.cardIds, state.message], [[], []])
  assert.equal(messageIsFull(state), false)
  assert.equal(addCard(state, 'go'), state)
})

test('a wrong full message does not pass', () => {
  let state = createChapterState(getLight, fixedRandom)
  state = addCard(state, 'move')
  state = addCard(state, 'light')
  const result = checkMessage(state)
  assert.equal(result.correct, false)
  assert.deepEqual(result.wrongIndices, [0])
  assert.equal(result.state.attempts, 1)
})

test('all authored messages pass and advance through every chapter', () => {
  let state = createChapterState(0, fixedRandom)
  for (let index = 0; index < challenges.length; index += 1) {
    for (const cardId of challenges[index].target ?? []) state = addCard(state, cardId)
    // A mini-game is finished on its own board, never by a message.
    assert.equal(checkMessage(state).correct, Boolean(challenges[index].target), challenges[index].id)
    if (index < challenges.length - 1) state = advanceChallenge(state, fixedRandom)
  }
  assert.equal(advanceChallenge(state, fixedRandom), null)
})
