import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { clipKey, findClip, findClips, loadVoiceClips, playClips } from '../src/voice-clips.js'
import { createWordSpeech } from '../src/speech.js'
import { voiceLines } from '../src/voice-lines.js'
import { challenges, cutscenes } from '../src/chapter-data.js'
import { messageText } from '../src/message-text.js'
import { kokoroJob, kokoroSaid, kokoroVoices, planClips, requestClip, spokenText, spokenWordTimes, voicesFrom, wordTimes } from '../scripts/generate-voice.mjs'

// A browser with scripted audio playback and animation frames.
const fakeWindow = () => {
  const frames = [], players = []
  class Audio {
    constructor(src) { this.src = src; this.currentTime = 0; this.paused = true; this.handlers = {}; players.push(this) }
    addEventListener(name, fn) { (this.handlers[name] ??= []).push(fn) }
    fire(name) { for (const fn of this.handlers[name] ?? []) fn() }
    play() { this.paused = false; return this.rejectPlay ? Promise.reject(new Error('blocked')) : Promise.resolve() }
    pause() { this.paused = true }
  }
  const win = {
    Audio, frames, players,
    requestAnimationFrame: fn => frames.push(fn),
    cancelAnimationFrame() {},
    setTimeout: () => 1, clearTimeout() {},
    document: { hidden: false, addEventListener() {} }, addEventListener() {},
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text } },
    speechSynthesis: { spoken: [], getVoices: () => [], cancel() {}, speak(u) { this.spoken.push(u.text) } },
  }
  const tick = ms => { win.players.at(-1).currentTime = ms / 1000; const pending = frames.splice(0); pending.forEach(fn => fn()) }
  return { win, tick }
}
const audio = { duck() {} }
const manifest = { clips: { [clipKey('Squidly goes to the cave.')]: { src: './public/voice/a.mp3', duration: 1600, words: [[0, 0], [8, 420], [13, 700], [16, 820], [20, 950]] } } }

test('every line the game can read aloud is on the recording list, word for word', () => {
  const lines = new Map(voiceLines().map(line => [line.text, line.speaker]))
  const keys = new Set([...lines.keys()].map(clipKey)), has = text => keys.has(clipKey(text))
  for (const beat of Object.values(cutscenes).flat()) assert.ok(has(beat.text), beat.text)
  for (const task of challenges) {
    assert.ok(has(`${task.prompt} ${task.hint}`), `${task.id} instructions`)
    if (task.target && !task.steps) assert.ok(has(messageText(task.target)), `${task.id} answer`)
    // A story is recorded by the sentence, so that any order of it is told in the same voice.
    for (const step of task.steps ?? []) for (const id of task.cardIds) assert.ok(has(`${step}, ${task.tells[id]}.`), `${task.id} ${step} ${id}`)
    if (task.successLine) assert.ok(has(task.successLine), `${task.id} success`)
  }
  for (const word of ['go', 'sound shell', 'look', 'shelter', 'squidly']) assert.ok(has(word), word)
  assert.equal(lines.get('Hey! No poking!'), 'squidly')
  assert.ok([...lines.values()].every(speaker => ['squidly', 'narrator', 'crab'].includes(speaker)))
  assert.equal(new Set([...lines.keys()].map(clipKey)).size, lines.size, 'no two lines share a recording')
})

test('a recording is found however the text is cased or spaced, and a missing list is harmless', async () => {
  assert.equal(findClip(manifest, '  squidly goes to   the cave. ').src, './public/voice/a.mp3')
  assert.equal(findClip(manifest, 'Squidly goes home.'), null)
  assert.equal(findClip(null, 'anything'), null)
  assert.equal(await loadVoiceClips(async () => ({ ok: false })), null)
  assert.equal(await loadVoiceClips(async () => { throw new Error('offline') }), null)
  assert.equal(await loadVoiceClips(async () => ({ ok: true, json: async () => ({ clips: {} }) })), null, 'an empty list means no recordings yet')
})

test('the shipped recordings cover every line as it is worded now', async () => {
  const shipped = JSON.parse(await readFile(new URL('../public/voice/manifest.json', import.meta.url), 'utf8'))
  // With no recordings the browser voice reads everything. With some, a line
  // left out or reworded would be read in a different voice from the rest.
  if (!Object.keys(shipped.clips).length) return
  const plan = planClips(voiceLines(), shipped.voices, shipped.model, shipped.provider === 'kokoro' ? kokoroSaid : undefined)
  for (const clip of plan) {
    assert.equal(shipped.clips[clipKey(clip.text)]?.src, `./public/voice/${clip.file}`, `"${clip.text}" is not recorded as it is worded now: run npm run voice`)
    assert.ok((await stat(new URL(`../public/voice/${clip.file}`, import.meta.url))).size > 0, clip.file)
  }
  assert.equal(Object.keys(shipped.clips).length, plan.length, 'a recording is listed for a line that is gone: run npm run voice')
})

test('a recorded line plays instead of the browser voice and moves the word bounce in time', async () => {
  const { win, tick } = fakeWindow()
  const speech = createWordSpeech(audio, win), heard = []
  speech.useClips(manifest)
  speech.speak('Squidly goes to the cave.', null, { sentence: true, onStart: () => heard.push('start'), onBoundary: index => heard.push(index) })
  assert.deepEqual(win.speechSynthesis.spoken, [], 'the browser voice stays silent')
  const player = win.players.at(-1)
  assert.equal(player.src, './public/voice/a.mp3')
  player.fire('playing'); tick(0)
  assert.deepEqual(heard, ['start', 0])
  tick(750)
  assert.deepEqual(heard, ['start', 0, 8, 13])
  tick(1000)
  assert.deepEqual(heard.slice(-2), [16, 20])
  const seen = []
  speech.subscribe(element => seen.push(element))
  player.fire('ended')
  assert.deepEqual(seen.at(-1), null, 'finishing releases the music duck and the Speak button')
  // A line with no recording still uses the browser voice.
  speech.speak('Squidly goes home.', null, { sentence: true })
  assert.deepEqual(win.speechSynthesis.spoken, ['Squidly goes home.'])
})

test('stopping silences the recording; a blocked or missing file falls back to the browser voice', async () => {
  const { win } = fakeWindow()
  const speech = createWordSpeech(audio, win)
  speech.useClips(manifest)
  speech.speak('Squidly goes to the cave.', null, { sentence: true })
  const first = win.players.at(-1)
  speech.cancel()
  assert.equal(first.paused, true)
  speech.speak('Squidly goes to the cave.', null, { sentence: true })
  win.players.at(-1).fire('error')
  assert.deepEqual(win.speechSynthesis.spoken, ['Squidly goes to the cave.'])
  const { win: blocked } = fakeWindow()
  const fallback = createWordSpeech(audio, blocked)
  fallback.useClips(manifest)
  blocked.Audio.prototype.rejectPlay = true
  fallback.speak('Squidly goes to the cave.', null, { sentence: true })
  await Promise.resolve(); await Promise.resolve()
  assert.deepEqual(blocked.speechSynthesis.spoken, ['Squidly goes to the cave.'])
  const lone = playClips(win, [{ src: 'x.mp3', words: [] }], {})
  lone.stop()
})

test('a story without a recording of its own is read from the recordings of its sentences, in one player', () => {
  const said = { clips: {
    [clipKey('First, we came home.')]: { src: 'home.mp3', duration: 1500, words: [[0, 0], [7, 500], [10, 700], [15, 900]] },
    [clipKey('Next, we met Crab.')]: { src: 'crab.mp3', duration: 1400, words: [[0, 0], [6, 400], [9, 600], [13, 800]] },
  } }
  const story = 'First, we came home. Next, we met Crab.'
  assert.deepEqual(findClips(said, story).map(part => [part.src, part.at]), [['home.mp3', 0], ['crab.mp3', 21]])
  assert.equal(findClips(said, 'First, we came home.').length, 1)
  assert.equal(findClips(said, `${story} Then, we danced.`), null, 'a sentence without a recording leaves the whole story to the browser voice')
  assert.equal(findClips(said, 'cave go'), null)

  const { win, tick } = fakeWindow()
  const speech = createWordSpeech(audio, win), heard = [], button = { classList: { add() {}, remove() {} } }, reading = []
  speech.useClips(said)
  speech.subscribe(element => reading.push(element))
  speech.speak(story, button, { sentence: true, onStart: () => heard.push('start'), onBoundary: index => heard.push(index) })
  const player = win.players[0]
  player.fire('playing'); tick(1000)
  assert.deepEqual(heard, ['start', 0, 7, 10, 15])
  player.fire('ended')
  assert.equal(player.src, 'crab.mp3')
  assert.equal(player.paused, false)
  assert.equal(reading.at(-1), button, 'still reading')
  tick(0); tick(900)
  assert.deepEqual(heard.slice(5), [21, 27, 30, 34], 'word places count from the start of the story')
  player.fire('ended')
  assert.equal(reading.at(-1), null)
  assert.equal(win.players.length, 1)
  assert.deepEqual(win.speechSynthesis.spoken, [])
})

test('the generator asks ElevenLabs for audio with timings and turns them into word starts', async () => {
  const text = 'Look for shelter.'
  const alignment = { characters: [...text], character_start_times_seconds: [...text].map((_, i) => i * .05), character_end_times_seconds: [...text].map((_, i) => i * .05 + .05) }
  assert.deepEqual(wordTimes(text, alignment), [[0, 0], [5, 250], [9, 450]])
  assert.deepEqual(wordTimes(text, { ...alignment, characters: ['x'] }).map(([index]) => index), [0, 5, 9], 'drifted alignment still gives one start per word')
  const calls = []
  const fetch = async (url, options) => { calls.push({ url, options }); return { ok: true, json: async () => ({ audio_base64: Buffer.from('mp3').toString('base64'), alignment }) } }
  const clip = await requestClip({ fetch, apiKey: 'secret', voiceId: 'voice1', modelId: 'eleven_multilingual_v2', text })
  assert.equal(calls[0].url, 'https://api.elevenlabs.io/v1/text-to-speech/voice1/with-timestamps?output_format=mp3_44100_128')
  assert.equal(calls[0].options.headers['xi-api-key'], 'secret')
  assert.deepEqual(JSON.parse(calls[0].options.body), { text, model_id: 'eleven_multilingual_v2' })
  assert.equal(clip.audio.toString(), 'mp3')
  assert.equal(clip.duration, 850)
  const failing = async () => ({ ok: false, status: 401, text: async () => 'bad key' })
  await assert.rejects(requestClip({ fetch: failing, apiKey: 'x', voiceId: 'v', modelId: 'm', text }), error => error.status === 401)
})

test('each speaker can have its own voice, and a re-run only records what changed', async () => {
  assert.deepEqual(voicesFrom({ ELEVENLABS_VOICE_ID: 'sq' }), { squidly: 'sq', narrator: 'sq', crab: 'sq' })
  assert.deepEqual(voicesFrom({ ELEVENLABS_VOICE_ID: 'sq', ELEVENLABS_NARRATOR_VOICE_ID: 'na', ELEVENLABS_CRAB_VOICE_ID: 'cr' }), { squidly: 'sq', narrator: 'na', crab: 'cr' })
  const lines = [{ text: 'Hello, Crab!', speaker: 'squidly' }, { text: 'The tunnel opened.', speaker: 'narrator' }]
  const voices = voicesFrom({ ELEVENLABS_VOICE_ID: 'sq', ELEVENLABS_NARRATOR_VOICE_ID: 'na' })
  const [a, b] = planClips(lines, voices, 'm1')
  assert.equal(a.voiceId, 'sq'); assert.equal(b.voiceId, 'na')
  assert.deepEqual(planClips(lines, voices, 'm1'), [a, b], 'same wording, voice and model: same file')
  assert.notEqual(planClips([{ ...lines[0], text: 'Hello, Crab!!' }], voices, 'm1')[0].file, a.file)
  const ignore = await readFile(new URL('../.gitignore', import.meta.url), 'utf8')
  assert.match(ignore, /^\.env\*$/m, 'a key kept in .env.local never reaches git')
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(main, /loadVoiceClips\(\)\.then\(manifest => \{ if \(manifest\) speech\.useClips\(manifest\)/)
  const ui = await readFile(new URL('../ui-preview-controls.js', import.meta.url), 'utf8')
  assert.match(ui, /Voice: AI-generated/)
})

test('Kokoro records every speaker with its default voice, and is told how to say what it would get wrong', async () => {
  assert.deepEqual(kokoroVoices, { squidly: 'af_heart', narrator: 'af_heart', crab: 'af_heart' })
  // Its own start for each word becomes that word's place in the text.
  assert.deepEqual(spokenWordTimes('Look for shelter.', [0, 250, 450], 900), [[0, 0], [5, 250], [9, 450]])
  assert.deepEqual(spokenWordTimes('Look for shelter.', [0, 450], 900), [[0, 0], [5, 265], [9, 476]], 'divided differently: spread over the clip')
  assert.deepEqual(spokenWordTimes('they', [], 400), [[0, 0]], 'a word on its own comes back without times')
  // A card name in capitals is not spelled out, and keeps its stress; AAC is spelled.
  assert.equal(spokenText('FIRST OPEN GATE, THEN GO.'), '[first](+2) [open](+2) [gate](+2), [then](+2) [go](+2).')
  assert.equal(spokenText('Use your AAC.'), '[use](/jˈuz/) your [aac](/ˌAˌAsˈi/).')
  assert.equal(spokenText('Squidly’s light won’t “glow”.'), 'Squidly\'s light won\'t “glow”.')
  assert.equal(spokenText('Look for shelter.'), 'Look for shelter.')
  // No word of the game's lines is left for Kokoro to spell, and none changes how the text divides into words.
  for (const { text } of voiceLines()) {
    assert.deepEqual(spokenText(text).match(/\p{Lu}{2,}/gu), null, text)
    assert.equal(spokenText(text).split(/\s+/u).length, text.split(/\s+/u).length, text)
  }
  // A sentence is slowed to the game's pace; a word on its own is stressed, not slowed, and said after a lead-in that is cut off.
  const lead = 'Here is the next word.'
  assert.deepEqual(kokoroJob('Look for shelter.'), { text: 'Look for shelter.', speed: 0.9, lead: '' })
  assert.deepEqual(kokoroJob('sound shell'), { text: 'sound shell', speed: 0.9, lead: '' })
  assert.deepEqual(kokoroJob('they'), { text: '[they](+2)', speed: 1, lead })
  assert.deepEqual(kokoroJob('won’t'), { text: '[won\'t](+2)', speed: 1, lead })
  assert.deepEqual(kokoroJob('use'), { text: '[use](/jˈuz/)', speed: 1, lead })
  assert.deepEqual(kokoroJob('a'), { text: '[a](/ˈA/)', speed: 1, lead })
  assert.equal(kokoroJob('A rock is blocking the way.').text, 'A rock is blocking the way.')
  // What Kokoro is asked names the file, so a changed rule records the line again.
  const [plain] = planClips([{ text: 'they', speaker: 'narrator' }], kokoroVoices, 'kokoro-82m-v1.0')
  const [asked] = planClips([{ text: 'they', speaker: 'narrator' }], kokoroVoices, 'kokoro-82m-v1.0', kokoroSaid)
  assert.notEqual(plain.file, asked.file)
  assert.equal(asked.text, 'they')
  const recorder = await readFile(new URL('../scripts/kokoro-voice.py', import.meta.url), 'utf8')
  assert.match(recorder, /"kokoro==0\.9\.4"/)
  const ui = await readFile(new URL('../ui-preview-controls.js', import.meta.url), 'utf8')
  assert.match(ui, /kokoro: ' \(Kokoro\)'/)
})
