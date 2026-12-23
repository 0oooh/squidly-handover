import test from 'node:test'
import assert from 'node:assert/strict'
import { connectSession, retryRound, validState, sessionRandom, shareSound } from '../src/session-sync.js'
import { challenges, cutscenes } from '../src/chapter-data.js'
import { chapterTransitions, playShots, shotDisplayDuration } from '../src/cinematics.js'
import { flowLevel, lockRound, pairsDeal, pairsRound, makeMaze, mazeRound, rideRound } from '../src/minigame-logic.js'
import { games, ridePosition } from '../src/arcade-games.js'
import { attachAccess } from '../src/session-access.js'

// Queue writes until the test chooses their server order, including echoes.
const client = (receive, initial = {}) => {
  const listeners = {}, writes = [], timers = []
  let now = 10000
  const clock = {
    Date: { now: () => now },
    setTimeout(run, delay) { timers.push({ run, at: now + delay }); return timers.length },
  }
  const api = {
    firebaseOnValue(path, callback) {
      assert.equal(listeners[path], undefined)
      listeners[path] = callback
      callback(initial[path] ?? null)
    },
    firebaseSet(path, raw) {
      assert.ok(Buffer.byteLength(JSON.stringify(raw)) <= 5120)
      writes.push({ path, raw, time: now })
    },
  }
  return {
    send: connectSession(api, receive, clock), writes,
    deliver({ path, raw }) { listeners[path](raw) },
    advance(ms) {
      const end = now + ms
      while (timers[0]?.at <= end) {
        const timer = timers.shift()
        now = timer.at
        timer.run()
      }
      now = end
    },
  }
}

test('concurrent edits converge on the last server write without a feedback loop', () => {
  for (const reverse of [true, false]) {
    const make = word => {
      const player = client({ state(value) {
        player.word = value.word
        player.send('state', value)
      } })
      player.word = word
      player.send('state', { word })
      return player
    }
    const a = make('get'), b = make('go')
    const order = reverse ? [b, a] : [a, b]
    for (const player of order) for (const peer of [a, b]) peer.deliver(player.writes[0])
    for (const player of order) {
      player.advance(200)
      assert.equal(player.word, reverse ? 'get' : 'go')
      assert.equal(player.writes.length, 1)
    }
  }
})

test('stale echoes, repeated reads and malformed packets are ignored on join', () => {
  const seen = []
  const a = client({ state: v => seen.push(v), say: v => seen.push(v) })
  a.send('state', { line: 1 })
  a.send('say', { what: 'read-dialogue' })
  a.send('state', { line: 2 })
  a.advance(200)
  for (const w of a.writes) a.deliver(w)
  assert.deepEqual(seen, [])
  const b = client({ state: (v, first) => seen.push([v.line, first]), say: v => seen.push(v.what) },
    { state: a.writes[2].raw, say: a.writes[1].raw })
  for (const w of a.writes) b.deliver(w)
  for (const raw of ['{', 'null', '{}', 42, 'x'.repeat(5121)]) b.deliver({ path: 'state', raw })
  a.send('say', { what: 'read-instructions' })
  b.deliver(a.writes.at(-1))
  b.deliver(a.writes.at(-1))
  assert.deepEqual(seen, [[2, true], 'read-instructions'])
})

test('fast drawing, volume and speech share the write budget and the final position survives', () => {
  const a = client({})
  for (let i = 0; i < 400; i++) {
    a.send('state', { round: { route: [i] } })
    if (i % 9 === 0) a.send('sound', { effects: .6 })
    if (i % 17 === 0) a.send('say', { what: 'read-instructions' })
    a.advance(5)
  }
  a.advance(1000)
  const states = a.writes.filter(w => w.path === 'state')
  assert.equal(JSON.parse(states.at(-1).raw).round.route[0], 399)
  for (const { time } of a.writes) {
    const within = w => w.time >= time && w.time < time + 1000
    assert.ok(a.writes.filter(within).length <= 20)
    assert.ok(states.filter(within).length <= 10)
  }
})

const snapshot = (task, changes) => ({
  task, done: task, attempts: 0, message: challenges[task].target ?? [],
  at: challenges[task].game ? 'game' : 'play', ...changes,
})
const gameIndex = name => challenges.findIndex(c => c.game === name)

test('all tasks and lines can be restored, invalid words or incomplete submissions cannot', () => {
  for (const [i, c] of challenges.entries()) {
    assert.ok(validState(snapshot(i, c.game ? { round: { seed: 42, try: 0 } } : { act: 'do' })))
    if (c.chapterStep === 0) assert.ok(validState(snapshot(i, { at: 'cinematic', scene: 'chapter' + (c.chapterIndex + 1) })))
  }
  for (const [scene, beats] of Object.entries(cutscenes)) {
    for (const line of beats.keys()) assert.ok(validState(snapshot(1, { at: 'cutscene', scene, line })))
    assert.equal(validState(snapshot(1, { at: 'cutscene', scene, line: beats.length })), false)
  }
  for (const message of [['get', 'get'], [null, 'light'], ['fake', 'light'], []]) {
    assert.equal(validState(snapshot(1, { act: 'do', message })), false)
  }
  assert.equal(validState(snapshot(1, { at: 'map' })), false)
  assert.ok(validState(snapshot(1, { act: 'map', message: [null, null] })))
})

test('the same seed restores every board including retries and rejects invalid rounds', () => {
  const board = seed => [
    flowLevel(lockRound, sessionRandom(seed)),
    pairsDeal(pairsRound, challenges[gameIndex('pairs')].words, sessionRandom(seed)),
    makeMaze(mazeRound, sessionRandom(seed)),
  ]
  for (const seed of [0, 1, 741, 0xffffffff]) assert.deepEqual(board(seed), board(seed))
  const check = (game, data) => validState(snapshot(gameIndex(game), { round: { seed: 7, try: 0, ...data } }))
  assert.ok(!check('pipes', { turns: [1], started: 3 }))
  assert.ok(!check('pairs', { flips: [8] }))
  assert.ok(!check('pairs', { skipped: true }))
  assert.ok(!check('maze', { route: [4, 5, 4], started: 1 }))
  assert.ok(!check('maze', { route: [0], rideAt: 10, driver: 'host', left: 3, marks: [] }))
  const { route } = board(7)[2]
  assert.ok(check('maze', { route, rideAt: 10, driver: 'participant', left: 2, marks: [2] }))
  assert.ok(check('maze', { route, rideAt: 10, driver: 'host', left: 0, marks: [2, 2, 2], skipped: true }))
})

test('ride position follows elapsed time and clamps at the finish after a hidden frame', () => {
  const last = 43, { gain, speed } = rideRound
  for (const turn of [1, 5, 11, 31]) {
    const elapsed = Math.log1p(turn * gain / last) * last / (speed * gain)
    assert.ok(Math.abs(ridePosition(last, speed, elapsed) - turn) < 1e-9)
  }
  assert.equal(ridePosition(last, speed, 100), last)
})

test('joining midway skips old shots and cues and waits only the remaining time', async () => {
  const shots = chapterTransitions.chapter3.shots
  const offset = shotDisplayDuration(shots[0]) + 1500
  let elapsed = 0
  const seen = []
  await playShots(shots, { offset, isCurrent: () => true,
    show: shot => seen.push(shot.scene), sound: name => seen.push(name), wait: ms => { elapsed += ms },
  })
  assert.equal(seen[0], shots[1].scene)
  assert.deepEqual(seen, shots.slice(1).flatMap((shot, i) =>
    [shot.scene, ...shot.cues.filter(cue => i || cue.at >= 1500).map(cue => cue.sound)]))
  assert.equal(elapsed + offset, shots.reduce((n, s) => n + shotDisplayDuration(s), 0))
})

test('switch and gaze activate dynamic buttons once while a pointer uses its original click', () => {
  let observe, clicks = 0
  const doc = {
    documentElement: { classList: { add() {} } }, head: { append() {} }, body: { nodeType: 1, isConnected: true, querySelectorAll: () => [] },
    createElement: localName => ({
      localName, setAttribute(k, v) { this[k] = v },
      addEventListener(k, fn) { this[k] = fn }, append(button) { button.parentElement = this },
    }),
    querySelectorAll: () => [button],
    defaultView: {
      addEventListener(type, fn) { fn() },
      MutationObserver: class {
        constructor(fn) { observe = fn }
        observe() {}
      },
    },
  }
  const button = { nodeType: 1, localName: 'button', isConnected: true, parentElement: doc.body,
    matches: selector => selector === '.aac-cell', closest: () => null, replaceWith() {},
    getClientRects: () => [{}], click: () => clicks++ }
  attachAccess({ setGridSize: (r, c) => assert.deepEqual([r, c], [12, 14]) }, doc)
  observe([{ addedNodes: [button] }])
  const box = button.parentElement
  assert.equal(box.localName, 'access-button')
  assert.equal(box['access-group'], '02-words')
  observe([{ addedNodes: [button] }])
  assert.equal(button.parentElement, box)
  button.click()
  for (const clickMode of ['click', 'switch', 'gaze']) box['access-click']({ clickMode })
  assert.equal(clicks, 3)
  button.disabled = true
  box['access-click']({ clickMode: 'switch' })
  assert.equal(clicks, 3)
})

test('remote reading respects the current task, stops on request and never echoes volume', () => {
  let click, emit, reads = 0, stops = 0
  const audio = { settings: { music: .2, effects: .5 }, subscribe(fn) { emit = fn },
    set(k, v) { this.settings = { ...this.settings, [k]: v }; emit(this.settings) } }
  const button = { id: 'speak-message', getClientRects: () => [{}], closest: () => button,
    getAttribute: () => 'Read message aloud', matches: () => false,
    click() { click({ target: button }); reads++ } }
  const doc = { addEventListener(type, fn) { click = fn }, getElementById: () => button, defaultView: {} }
  const shared = shareSound(audio, { cancel() { stops++ } }, doc, () => 'play/1', (...args) => b.send(...args))
  const b = client(shared)
  const a = client({})
  for (const [context, stop] of [['play/2', false], ['play/1', false], ['play/1', true]]) {
    a.send('say', { context, what: button.id, stop })
    a.advance(100)
    b.deliver(a.writes.at(-1))
  }
  a.send('sound', { music: .7, effects: .3 })
  b.deliver(a.writes.at(-1))
  assert.deepEqual([reads, stops, b.writes.length], [1, 1, 0])
  assert.deepEqual(audio.settings, { music: .7, effects: .3 })
  audio.set('music', .8)
  assert.equal(JSON.parse(b.writes[0].raw).music, .8)
})

const makeBoard = (name, seed) => {
  const noop = () => {}
  const button = () => {
    const classes = new Set()
    return { style: { setProperty: noop }, setAttribute(k, v) { this[k] = v },
      classList: { contains: k => classes.has(k), remove: k => classes.delete(k),
        add: k => classes.add(k), toggle: (k, on) => on ? classes.add(k) : classes.delete(k) } }
  }
  const buttons = Array.from({ length: name === 'pairs' ? 8 : 9 }, button)
  const root = { ...button(), firstElementChild: button(), querySelectorAll: () => buttons, querySelector: button }
  const field = { firstElementChild: root }
  const changes = [], voices = []
  const round = games[name].round({
    field, clock: { after: () => noop }, meter: { ready: noop, time: noop, stop: noop, lights: noop },
    sfx: noop, focus: noop, live: () => true, onPress(b, fn) { b.press = fn }, say: noop,
    ease: 0, challenge: challenges[gameIndex(name)], face: noop, hasArt: noop,
    speak: word => voices.push(word), random: sessionRandom(seed), update: data => changes.push(data),
  })
  return { buttons, round, changes, voices, labels: () => buttons.map(b => b['aria-label']) }
}

test('pipe rotations are absolute, including corrections to a concurrent turn', () => {
  const a = makeBoard('pipes', 435), b = makeBoard('pipes', 435)
  const before = b.labels()
  a.buttons[0].press()
  b.buttons[4].press()
  b.round.sync(a.changes[0])
  assert.deepEqual(b.labels(), a.labels())
  assert.deepEqual(b.labels().slice(1), before.slice(1))
  b.buttons[7].press()
  a.round.sync(b.changes.at(-1))
  assert.deepEqual(a.labels(), b.labels())
  assert.equal(a.changes.length, 1)
})

test('a late player sees both faces of the pair without hearing old card names', () => {
  const a = makeBoard('pairs', 37), b = makeBoard('pairs', 37)
  const cards = pairsDeal(pairsRound, challenges[gameIndex('pairs')].words, sessionRandom(37))
  a.buttons[0].press()
  b.round.sync(a.changes[0])
  b.buttons[cards.lastIndexOf(cards[0])].press()
  a.round.sync(b.changes[0])
  const c = makeBoard('pairs', 37)
  c.round.sync(b.changes[0])
  assert.deepEqual(a.labels(), b.labels())
  assert.deepEqual(c.labels(), a.labels())
  assert.equal(c.labels().filter(label => label.endsWith('a pair')).length, 2)
  assert.equal(c.voices.length, 1)
  assert.equal(c.changes.length, 0)
})

test('a maze timeout keeps the walls and a ride retry hands control to the player who retries', () => {
  const seed = 471, maze = makeMaze(mazeRound, sessionRandom(seed))
  const retry = retryRound(seed, 1, { maze }, 'participant')
  assert.equal(retry.route, undefined)
  assert.deepEqual(makeMaze(mazeRound, sessionRandom(retry.seed)), maze)
  for (const role of ['participant', 'host']) {
    const ride = retryRound(seed, 2, { maze, route: maze.route }, role)
    assert.equal(ride.driver, role)
    assert.equal(ride.seed, seed)
    assert.equal(ride.left, rideRound.slips)
    assert.ok(validState(snapshot(gameIndex('maze'), { round: ride })))
  }
  assert.equal(retryRound(0xffffffff, 1, {}, 'host').seed, 0)
})

test('a map launch or retry cancels a buffered move on the previous board', () => {
  const task = gameIndex('maze')
  for (const destination of [snapshot(1, { act: 'map' }), snapshot(task, { round: { seed: 5, try: 1 } })]) {
    const received = []
    const a = client({ state: v => received.push(v.task) }), b = client({})
    a.send('state', snapshot(task, { round: { seed: 5, try: 0 } }))
    a.send('state', snapshot(task, { round: { seed: 5, try: 0, started: 10000, route: [0, 1] } }))
    b.send('state', destination)
    a.deliver(b.writes[0])
    a.advance(200)
    assert.deepEqual(received, [destination.task])
    assert.equal(a.writes.length, 1)
  }
})

test('browsing never changes the shared phase and a fast first edit keeps the map launch', () => {
  const a = client({})
  a.send('sound', { music: .2, effects: .6 })
  a.send('state', snapshot(1, { act: 'map', message: [null, null] }))
  a.send('state', snapshot(1, { message: ['get', null] }))
  a.advance(200)
  const state = JSON.parse(a.writes.at(-1).raw)
  assert.equal(state.at, 'play')
  assert.equal(state.act, 'map')
  assert.deepEqual(state.message, ['get', null])
})
