import test from 'node:test'
import assert from 'node:assert/strict'
import { createWordSpeech, englishVoice, spokenWord } from '../src/speech.js'

const setup = (supported = true) => {
  const utterances = [], ducks = [], handlers = {}, timers = new Map()
  let nextId = 0, cancels = 0, listener
  const audio = {
    settings: { speech: true },
    duck(value) { ducks.push(value) },
    subscribe(callback) { listener = callback; callback(this.settings) },
    toggle(value) { this.settings.speech = value; listener(this.settings) },
  }
  const win = {
    document: { hidden: false, addEventListener(name, callback) { handlers[name] = callback } },
    addEventListener(name, callback) { handlers[name] = callback },
    setTimeout(callback) { timers.set(++nextId, callback); return nextId },
    clearTimeout(id) { timers.delete(id) },
    SpeechSynthesisUtterance: supported ? class { constructor(text) { this.text = text } } : undefined,
    speechSynthesis: { getVoices: () => [], speak(value) { utterances.push(value) }, cancel() { cancels++ } },
  }
  const speech = createWordSpeech(audio, win)
  return { audio, win, speech, utterances, ducks, handlers, timers, cancels: () => cancels }
}

test('pronounces one word without punctuation, retaining apostrophes and compound words', () => {
  assert.equal(spokenWord('Clear.'), 'Clear')
  assert.equal(spokenWord('“three-part”'), 'three-part')
  assert.equal(spokenWord('isn’t'), 'isn’t')
  assert.equal(spokenWord('…'), '')
})
test('prefers local English voice and Australian English when available', () => {
  const remote = { lang: 'en-AU', localService: false }
  const local = { lang: 'en-US', localService: true }
  const au = { lang: 'en-AU', localService: true }
  assert.equal(englishVoice([remote, local]), local)
  assert.equal(englishVoice([remote, local, au]), au)
  // An installed higher-quality voice comes first, whatever its accent.
  const premium = { lang: 'en-US', localService: true, name: 'Ava (Premium)' }
  const enhancedAu = { lang: 'en-AU', localService: true, name: 'Karen (Enhanced)' }
  assert.equal(englishVoice([au, premium]), premium)
  assert.equal(englishVoice([au, premium, enhancedAu]), enhancedAu)
  assert.equal(englishVoice([{ lang: 'ko-KR', localService: true }]), undefined)
})
test('rapid taps replace speech; stale completion cannot unduck a newer word', () => {
  const { speech, utterances, ducks, cancels } = setup()
  speech.speak('Clear.')
  speech.speak('entrance.')
  assert.deepEqual(utterances.map(item => item.text), ['Clear', 'entrance'])
  assert.equal(cancels(), 2)
  utterances[0].onend()
  assert.equal(ducks.at(-1), true)
  utterances[1].onend()
  assert.equal(ducks.at(-1), false)
})
test('TTS off cancels current speech and prevents both word/card reads', () => {
  const { speech, audio, utterances, timers, ducks } = setup()
  speech.speak('sound shell')
  audio.toggle(false)
  speech.speak('clear')
  assert.equal(utterances.length, 1)
  assert.equal(ducks.at(-1), false)
  assert.equal(timers.size, 0)
  audio.toggle(true)
  speech.speak('go')
  assert.equal(utterances.length, 2)
})
test('hidden page, synthesis errors, missing completion events restore audio', () => {
  const { speech, utterances, win, handlers, timers, ducks } = setup()
  speech.speak('clear')
  utterances[0].onerror()
  assert.equal(ducks.at(-1), false)
  speech.speak('cave')
  for (const callback of [...timers.values()]) callback()
  assert.equal(ducks.at(-1), false)
  speech.speak('go')
  win.document.hidden = true
  handlers.visibilitychange()
  speech.speak('stop')
  assert.equal(utterances.length, 3)
  assert.equal(ducks.at(-1), false)
})
test('missing speech support does not interrupt the game', () => {
  const { speech, utterances } = setup(false)
  assert.equal(speech.supported, false)
  speech.speak('clear')
  speech.cancel()
  assert.equal(utterances.length, 0)
})

test('captions hear the start and word positions of the current reading only', () => {
  const { speech, utterances } = setup()
  const heard = []
  speech.speak('Squidly goes home.', null, { sentence: true, onStart: () => heard.push('start'), onBoundary: index => heard.push(index) })
  utterances[0].onstart()
  utterances[0].onboundary({ name: 'sentence', charIndex: 0 })
  utterances[0].onboundary({ name: 'word', charIndex: 0 })
  utterances[0].onboundary({ name: 'word', charIndex: 8 })
  assert.deepEqual(heard, ['start', 0, 8])
  speech.speak('go')
  utterances[0].onboundary({ name: 'word', charIndex: 13 })
  utterances[1].onstart(); utterances[1].onboundary({ name: 'word', charIndex: 0 })
  assert.deepEqual(heard, ['start', 0, 8], 'a replaced reading stays silent and plain words need no hooks')
})

test('a reading that interrupts speech starts only after the engine lets go of the old one', () => {
  const spoken = [], timers = new Map(), heard = []
  let nextId = 0
  const audio = { settings: { speech: true }, duck() {}, subscribe(callback) { callback(this.settings) } }
  const win = {
    document: { hidden: false, addEventListener() {} },
    addEventListener() {},
    setTimeout(callback, delay) { timers.set(++nextId, { callback, delay }); return nextId },
    clearTimeout(id) { timers.delete(id) },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text } },
    // Talking from the first speak() on: every later reading interrupts one.
    speechSynthesis: { get speaking() { return spoken.length > 0 }, getVoices: () => [], speak(value) { spoken.push(value) }, cancel() {} },
  }
  const speech = createWordSpeech(audio, win)
  speech.subscribe(element => heard.push(element))
  const fallback = () => [...timers.values()].filter(timer => timer.delay === 250).at(-1)
  speech.speak('cave')
  const [word] = spoken, button = { classList: { add() {}, remove() {} } }
  speech.speak('Squidly goes to the cave.', button, { sentence: true })
  assert.equal(heard.at(-1), button, 'shown as reading straight away')
  assert.equal(spoken.length, 1, 'not queued in the same breath as cancel()')
  word.onerror({ error: 'interrupted' })
  assert.deepEqual(spoken.map(utterance => utterance.text), ['cave', 'Squidly goes to the cave.'])
  word.onend?.()
  assert.equal(fallback(), undefined, 'confirmation cancels the fallback')
  assert.equal(spoken.length, 2, 'started exactly once')
  // An engine that never confirms still starts the next reading shortly.
  speech.speak('go')
  fallback().callback()
  assert.equal(spoken.at(-1).text, 'go')
  // Stopping before the engine confirms means nothing more is said.
  speech.speak('rock')
  speech.cancel()
  fallback().callback()
  assert.equal(spoken.at(-1).text, 'go')
})
