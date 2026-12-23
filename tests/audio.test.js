import test from 'node:test'
import assert from 'node:assert/strict'
import { stat, readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { audioSettings, soundFiles, createGameAudio, musicFadeSeconds } from '../src/audio.js'
import { musicTracks, musicForChallenge } from '../src/music.js'
import { challenges, chapters } from '../src/chapter-data.js'

const setup = ({ blocked = false, delayed = false, suspended = false, vorbis = true } = {}) => {
  const events = {}, nodes = [], gains = [], stored = new Map(), media = [], timers = new Map()
  let resolves = [], plays = 0, pauses = 0, suspends = 0, clock = 0
  const pendingMusic = []
  const doc = { hidden: false, addEventListener(name, callback) { events[name] = callback } }
  const win = {
    document: doc, performance: { now: () => 100 },
    localStorage: { getItem: key => stored.get(key), setItem(key, value) { stored.set(key, value) } },
    addEventListener(name, callback) { events[name] = callback },
    setTimeout(callback) { const id = Symbol(); timers.set(id, callback); return id },
    clearTimeout(id) { timers.delete(id) },
    fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(4) }),
    Audio: class {
      constructor() { media.push(this) }
      currentTime = 0
      paused = true
      canPlayType(type) { return vorbis && type === 'audio/ogg; codecs="vorbis"' ? 'probably' : '' }
      addEventListener() {}
      play() {
        plays++
        if (blocked) return Promise.reject({ name: 'NotAllowedError' })
        if (delayed) return new Promise(resolve => pendingMusic.push(() => { this.paused = false; resolve() }))
        this.paused = false; return Promise.resolve()
      }
      pause() { pauses++; this.paused = true }
    },
    AudioContext: class {
      state = suspended ? 'suspended' : 'running'; get currentTime() { return clock }
      createGain() {
        const values = []; values.events = []
        const gain = { connect() {}, gain: {
          setTargetAtTime(v) { values.push(v) },
          cancelScheduledValues(t) { values.events.push(['cancel', t]) },
          setValueAtTime(v, t) { values.push(v); values.events.push(['set', v, t]) },
          linearRampToValueAtTime(v, t) { values.push(v); values.events.push(['ramp', v, t]) },
        } }; gains.push(values); return gain
      }
      createMediaElementSource(element) { assert.equal(element.crossOrigin, 'anonymous'); return { connect() {} } }
      decodeAudioData() { return new Promise(resolve => resolves.push(resolve)) }
      createBufferSource() { const source = { started: false, stopped: false, connect() {}, disconnect() {}, start() { this.started = true }, stop() { this.stopped = true } }; nodes.push(source); return source }
      suspend() { suspends++; return Promise.resolve() }
      resume() { this.state = 'running'; return Promise.resolve() }
    },
  }
  doc.createElement = tag => { assert.equal(tag, 'audio'); return new win.Audio() }
  const audio = createGameAudio(win)
  const loaded = async () => { await new Promise(resolve => setImmediate(resolve)); resolves.forEach(resolve => resolve({})); resolves = []; await new Promise(resolve => setImmediate(resolve)) }
  return { audio, doc, events, nodes, gains, stored, loaded, media, timers, pendingMusic,
    tick: seconds => { clock += seconds }, allow: () => { blocked = false },
    plays: () => plays, pauses: () => pauses, suspends: () => suspends }
}

test('volumes go in steps of 10%; old or malformed data is made to fit, and an old speech switch is forgotten', () => {
  assert.deepEqual(audioSettings(null), { music: 0.2, effects: 0.5 })
  assert.deepEqual(audioSettings({ speech: false, music: -1, effects: 2 }), { music: 0, effects: 1 })
  assert.deepEqual(audioSettings({ music: NaN, effects: 'loud' }), audioSettings(null))
  // A slider used to leave any percentage behind.
  assert.deepEqual(audioSettings({ music: 0.22, effects: 0.57 }), { music: 0.2, effects: 0.6 })
  // Ten steps up from silence reach full volume through round numbers only.
  let music = 0
  const heard = []
  for (let step = 0; step < 11; step++) heard.push(music = audioSettings({ music: music + 0.1 }).music)
  assert.deepEqual(heard, [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1])
  for (let step = 0; step < 11; step++) music = audioSettings({ music: music - 0.1 }).music
  assert.equal(music, 0)
})
test('music, including the AAC fallback, and effects stay under 6 MiB', async () => {
  const files = [...Object.values(soundFiles), ...Object.values(musicTracks).flatMap(({ file, fallback }) => fallback ? [file, fallback] : [file])]
  let bytes = 0
  for (const file of files) {
    const info = await stat(new URL(`../public/audio/${file}`, import.meta.url))
    assert.ok(info.size > 500, file)
    bytes += info.size
  }
  assert.ok(bytes < 6 * 1024 * 1024, `${bytes} bytes`)
})
test('AAC click and drop both use the shared TTS; old synthetic beeps are gone', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(main, /speech\.speak\(cards\[cardId\]\.label\.toLowerCase\(\)\)/)
  assert.match(main, /speech\.speak\(card\.label\.toLowerCase\(\)\)/)
  assert.doesNotMatch(main, /createOscillator|tone\(/)
})

test('dialogue advancement uses its own short click, not the card removal cue', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  const advance = main.split('const advanceCutsceneBeat = () => {')[1].split('const startCutscene')[0]
  assert.match(advance, /audio\.play\('next'\)/)
  assert.doesNotMatch(advance, /audio\.play\('card-remove'\)/)
  assert.notEqual(soundFiles.next, soundFiles['card-remove'])
  const h = setup()
  h.audio.unlock(); await h.loaded()
  await h.audio.play('next')
  assert.equal(h.nodes.length, 1)
  assert.equal(h.nodes[0].started, true)
  h.audio.set('effects', 0)
  await h.audio.play('next')
  assert.equal(h.nodes.length, 1, 'navigation respects the effects mute')
})

test('music attempts autoplay explicitly; volumes persist and TTS ducks a separate bus', async () => {
  const { audio, plays, pauses, gains, stored, loaded } = setup()
  assert.equal(plays(), 0)
  audio.tryAutoplay()
  await loaded()
  assert.equal(plays(), 1)
  audio.duck(true)
  assert.equal(gains[1].at(-1), 0.2 * 0.18)
  audio.set('music', 0.4)
  assert.equal(gains[1].at(-1), 0.4 * 0.18)
  audio.duck(false)
  assert.equal(gains[1].at(-1), 0.4)
  audio.set('music', 0)
  assert.equal(pauses(), 1)
  assert.equal(JSON.parse(stored.get('squidly-audio-v1')).music, 0)
})
test('reset or mute during an effect download discards the stale sound', async () => {
  for (const operation of ['reset', 'mute']) {
    const { audio, nodes, loaded } = setup()
    const pending = audio.play('card-place')
    if (operation === 'reset') audio.reset()
    else audio.set('effects', 0)
    await loaded()
    await pending
    assert.equal(nodes.length, 0)
  }
})
test('effects are capped, and hiding the page stops all sound sources', async () => {
  const { audio, nodes, loaded, events, doc, pauses, suspends } = setup()
  audio.unlock()
  await loaded()
  for (let i = 0; i < 5; i++) await audio.play('card-place')
  assert.equal(nodes.filter(node => node.started && !node.stopped).length, 4)
  doc.hidden = true
  events.visibilitychange()
  assert.equal(nodes.filter(node => !node.stopped).length, 0)
  assert.equal(pauses(), 1)
  assert.equal(suspends(), 1)
})

test('cutscene music is lazy and crossfades; immediate skip cancels old cleanup', async () => {
  const { audio, media, gains, timers, loaded, tick } = setup()
  audio.unlock()
  await loaded(); tick(3)
  assert.equal(media.length, 1)
  audio.setMusic('cinematic')
  await loaded()
  assert.equal(media[1].src, './public/audio/cinematic.mp3')
  assert.equal(gains[2].at(-1), 0)
  assert.equal(gains[3].at(-1), .72)
  assert.equal(gains[3].events.at(-1)[2], 3 + musicFadeSeconds)
  const count = gains[3].events.length
  audio.unlock(); audio.duck(true)
  assert.equal(gains[3].events.length, count, 'clicks and TTS do not shorten the fade')
  tick(1.2)
  audio.setMusic('game')
  await loaded()
  assert.equal(timers.size, 1)
  timers.values().next().value()
  assert.equal(media[0].paused, false)
  assert.equal(media[1].paused, true)
  assert.equal(gains[2].at(-1), .8)
  assert.equal(gains[3].at(-1), 0)
  assert.ok(Math.abs(gains[3].events.at(-2)[1] - .36) < .001, 'reverse holds the current level')
})

test('mute, hidden page and reset apply to both looping music tracks', async () => {
  const { audio, media, events, doc, gains, loaded } = setup()
  audio.unlock()
  await loaded()
  audio.setMusic('cinematic')
  await loaded()
  assert.ok(media.every(track => track.loop))
  audio.set('music', 0)
  assert.ok(media.every(track => track.paused))
  audio.set('music', 0.3)
  audio.duck(true)
  assert.equal(gains[1].at(-1), 0.3 * 0.18)
  doc.hidden = true
  events.visibilitychange()
  await loaded()
  assert.ok(media.every(track => track.paused))
  audio.reset()
  doc.hidden = false
  events.visibilitychange()
  assert.equal(media[0].paused, false)
  assert.equal(media[1].paused, true)
})

test('blocked autoplay is visible and a later gesture retries; saved mute stays muted', async () => {
  const h = setup({ blocked: true })
  h.audio.tryAutoplay(); await h.loaded()
  assert.equal(h.audio.playback, 'blocked')
  h.allow(); h.audio.unlock(); await h.loaded()
  assert.equal(h.audio.playback, 'playing')
  h.audio.set('music', 0)
  const count = h.plays()
  h.audio.tryAutoplay(); h.audio.unlock(); await h.loaded()
  assert.equal(h.plays(), count)
})

test('skip while incoming audio is loading cannot pause the chapter or leave a late score', async () => {
  const h = setup({ delayed: true })
  h.audio.unlock(); h.pendingMusic.shift()(); await h.loaded(); h.tick(3)
  h.audio.setMusic('cinematic')
  assert.equal(h.media[0].paused, false)
  assert.equal(h.gains[2].at(-1), .8, 'outgoing music held until incoming ready')
  h.audio.setMusic('game')
  h.pendingMusic.shift()(); await h.loaded()
  assert.equal(h.media[0].paused, false)
  assert.equal(h.media[1].paused, true)
  assert.equal(h.gains[2].at(-1), .8)
})

test('resuming the context cannot report music playing while media is still loading', async () => {
  const h = setup({ suspended: true, delayed: true })
  h.audio.tryAutoplay(); await h.loaded()
  assert.notEqual(h.audio.playback, 'playing')
  h.pendingMusic.shift()(); await h.loaded()
  assert.equal(h.audio.playback, 'playing')
})

test('only the pipe, memory and reef challenges leave the underwater theme', () => {
  const arcade = challenges.filter(task => musicForChallenge(task) === 'arcade')
  assert.deepEqual(arcade.map(task => task.id), ['open-echo-gate', 'shell-pictures', 'reef-passage'])
  for (const task of challenges) if (!arcade.includes(task)) assert.equal(musicForChallenge(task), 'game')
})

test('the underwater theme resumes after arcade play in both browser formats', async () => {
  for (const vorbis of [true, false]) {
    const h = setup({ vorbis })
    h.audio.unlock(); await h.loaded(); h.tick(3)
    assert.equal(h.media[0].src, './public/audio/underwater.' + (vorbis ? 'ogg' : 'm4a'))
    h.media[0].currentTime = 37
    h.audio.setMusic('arcade'); await h.loaded(); h.tick(3)
    h.timers.values().next().value()
    assert.equal(h.media[1].src, './public/audio/arcade-puzzle.mp3')
    assert.deepEqual(h.media.map(track => track.paused), [true, false])
    h.audio.setMusic('game'); await h.loaded(); h.tick(3)
    h.timers.values().next().value()
    assert.deepEqual(h.media.map(track => track.paused), [false, true])
    assert.equal(h.media[0].currentTime, 37)
    assert.equal(h.gains[2].at(-1), .8)
  }
})

test('opening and restarting play the film without briefly starting the underwater score', async () => {
  const h = setup()
  h.audio.setMusic('cinematic')
  h.audio.unlock()
  await h.loaded()
  h.media[0].currentTime = 15
  h.audio.setMusic('arcade')
  await h.loaded()
  h.audio.reset('cinematic')
  await h.loaded()
  assert.deepEqual(h.media.map(track => track.src), ['./public/audio/cinematic.mp3', './public/audio/arcade-puzzle.mp3'])
  assert.equal(h.media[0].currentTime, 0)
  assert.equal(h.gains[2].at(-1), musicTracks.cinematic.trim)
})

test('chapter openings return from the film to the underwater score', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  const handler = main.slice(main.indexOf('const startCutscene ='), main.indexOf('const enterChapterOne ='))
  const changes = []
  const state = {}
  const start = runInNewContext(handler + '\nstartCutscene', {
    chapters, challenges, state, audio: { setMusic: mode => changes.push(mode) },
    speech: { cancel() {} }, jelly: { cancel() {} }, minigames: { stop() {} }, clearReactions() {},
    chapterGoals: { show() {} }, showCutsceneBeat() {}, gameFocus: { move() {} }, elements: {},
  })
  for (let index = 2; index < chapters.length; index++) {
    state.challengeIndex = challenges.findIndex(task => task.chapterIndex === index)
    start(challenges[state.challengeIndex - 1].nextCutscene)
    assert.deepEqual(changes, [])
    start(chapters[index].openingCutscene)
    assert.deepEqual(changes.splice(0), ['game'])
  }
})

test('a rapid jump from a film through a puzzle to the story leaves only the underwater track playing', async () => {
  const h = setup()
  assert.equal(h.media.length, 0, 'no score is downloaded before playback')
  h.audio.unlock(); await h.loaded(); h.tick(3)
  h.audio.setMusic('cinematic'); await h.loaded()
  h.audio.setMusic('arcade'); await h.loaded()
  h.audio.setMusic('game'); await h.loaded()
  assert.equal(h.media.length, 3)
  assert.equal(h.timers.size, 1)
  h.timers.values().next().value()
  assert.deepEqual(h.media.map(track => track.paused), [false, true, true])
  h.audio.setMusic('not-a-track')
  assert.equal(h.media.length, 3)
  h.audio.set('music', 0)
  assert.ok(h.media.every(track => track.paused))
  h.audio.set('music', .3); await h.loaded()
  assert.deepEqual(h.media.map(track => track.paused), [false, true, true])
})

test('a late cinematic download never overrides a newer arcade request', async () => {
  const h = setup({ delayed: true })
  h.audio.unlock(); h.pendingMusic.shift()(); await h.loaded(); h.tick(3)
  h.audio.setMusic('cinematic')
  h.audio.setMusic('arcade')
  const stale = h.pendingMusic.shift(), current = h.pendingMusic.shift()
  current(); await h.loaded()
  stale(); await h.loaded()
  h.timers.values().next().value()
  assert.deepEqual(h.media.map(track => track.paused), [true, true, false])
  assert.equal(h.gains[4].at(-1), musicTracks.arcade.trim)
})
