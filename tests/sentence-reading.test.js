import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { attachSentenceReading, spokenWords } from '../src/sentence-reading.js'
import { createWordSpeech } from '../src/speech.js'

const setup = (supported = true) => {
  const utterances = [], timers = new Map(), listeners = [], events = {}
  let nextTimer = 0
  const audio = {
    settings: { speech: true }, ducked: false,
    duck(value) { this.ducked = value },
    subscribe(callback) { listeners.push(callback); callback(this.settings) },
    setSpeech(value) { this.settings.speech = value; listeners.forEach(callback => callback(this.settings)) },
  }
  const win = {
    document: { hidden: false, addEventListener(key, fn) { events[key] = fn } },
    addEventListener(key, fn) { events[key] = fn },
    setTimeout(callback, delay) { timers.set(++nextTimer, { callback, delay }); return nextTimer },
    clearTimeout(id) { timers.delete(id) },
    SpeechSynthesisUtterance: supported ? class { constructor(text) { this.text = text } } : undefined,
    speechSynthesis: { getVoices: () => [], cancel() {}, speak(utterance) { utterances.push(utterance) } },
  }
  const makeButton = () => {
    const classes = new Set(), handlers = {}
    return {
      disabled: true, attributes: {},
      classList: { add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name) },
      setAttribute(key, value) { this.attributes[key] = value },
      addEventListener(key, fn) { handlers[key] = fn },
      click() { handlers.click() },
    }
  }
  const instructions = makeButton(), dialogue = makeButton()
  const prompt = { dataset: { readText: 'Clear the entrance.' }, textContent: 'Clear the entrance' }
  const hint = { dataset: { readText: 'Build a three-part message to move the obstacle.' } }
  const line = { dataset: { readText: 'The light revealed a narrow entrance.' } }
  const speech = createWordSpeech(audio, win)
  attachSentenceReading([
    { button: instructions, containers: [prompt, hint], label: 'Read instructions aloud' },
    { button: dialogue, containers: [line], label: 'Read dialogue aloud' },
  ], speech, audio)
  return { audio, speech, win, events, instructions, dialogue, prompt, hint, line, utterances, timers }
}

test('one click reads the current instruction and hint, with no automatic speech', () => {
  const { instructions, prompt, hint, utterances, audio } = setup()
  assert.equal(utterances.length, 0)
  assert.equal(instructions.disabled, false)
  instructions.click()
  assert.equal(utterances[0].text, 'Clear the entrance. Build a three-part message to move the obstacle.')
  assert.equal(instructions.attributes['aria-label'], 'Stop reading')
  assert.equal(instructions.classList.contains('is-speaking'), true)
  assert.equal(audio.ducked, true)
  utterances[0].onend()
  prompt.dataset.readText = 'Tell Squidly what is needed.'
  hint.dataset.readText = 'It is too dark to see inside the cave.'
  instructions.click()
  assert.equal(utterances[1].text, 'Tell Squidly what is needed. It is too dark to see inside the cave.')
})

test('sentence reading preserves question and exclamation punctuation', () => {
  const { dialogue, line, utterances } = setup()
  for (const text of ['Whoa... where am I?', 'That tickles!']) {
    line.dataset.readText = text
    dialogue.click()
    assert.equal(utterances.at(-1).text, text)
    utterances.at(-1).onend()
  }
})

test('second click stops; another sentence or word replaces the current speech', () => {
  const { instructions, dialogue, utterances, speech, audio } = setup()
  instructions.click()
  instructions.click()
  assert.equal(utterances.length, 1)
  assert.equal(audio.ducked, false)
  assert.equal(instructions.attributes['aria-label'], 'Read instructions aloud')
  instructions.click()
  dialogue.click()
  assert.equal(utterances.at(-1).text, 'The light revealed a narrow entrance.')
  assert.equal(instructions.classList.contains('is-speaking'), false)
  assert.equal(dialogue.classList.contains('is-speaking'), true)
  utterances[1].onend()
  assert.equal(dialogue.attributes['aria-label'], 'Stop reading')
  speech.speak('cave')
  assert.equal(dialogue.attributes['aria-label'], 'Read dialogue aloud')
  assert.equal(dialogue.classList.contains('is-speaking'), false)
})

test('the shared setting cancels and disables both buttons; enabling does not autoplay', () => {
  const { instructions, dialogue, audio, utterances } = setup()
  dialogue.click()
  audio.setSpeech(false)
  for (const button of [instructions, dialogue]) {
    assert.equal(button.disabled, true)
    assert.equal(button.classList.contains('is-speaking'), false)
    button.click()
  }
  assert.equal(utterances.length, 1)
  assert.equal(audio.ducked, false)
  audio.setSpeech(true)
  assert.equal(instructions.disabled, false)
  assert.equal(utterances.length, 1)
})

test('completion, errors, cancellation and leaving the page restore the button and music', () => {
  const { instructions, utterances, speech, win, events, audio } = setup()
  for (const finish of [() => utterances.at(-1).onend(), () => utterances.at(-1).onerror(), () => speech.cancel()]) {
    instructions.click()
    finish()
    assert.equal(instructions.attributes['aria-label'], 'Read instructions aloud')
    assert.equal(audio.ducked, false)
  }
  instructions.click()
  win.document.hidden = true
  events.visibilitychange()
  assert.equal(instructions.classList.contains('is-speaking'), false)
  assert.equal(audio.ducked, false)
})

test('long sentences get more than the old eight-second word timeout', () => {
  const { instructions, timers, speech, audio } = setup()
  instructions.click()
  const sentenceTimer = [...timers.values()][0]
  assert.ok(sentenceTimer.delay > 8000)
  sentenceTimer.callback()
  assert.equal(audio.ducked, false)
  assert.equal(instructions.attributes['aria-label'], 'Read instructions aloud')
  speech.speak('cave')
  assert.equal([...timers.values()][0].delay, 8000)
})

test('unsupported speech leaves ordinary game controls unaffected', () => {
  const { instructions, dialogue, utterances } = setup(false)
  assert.equal(instructions.disabled, true)
  assert.equal(dialogue.disabled, true)
  instructions.click()
  assert.equal(utterances.length, 0)
  assert.match(instructions.title, /unavailable/)
})

test('both reader buttons are shipped and dialogue exit cancels any unfinished sentence', async () => {
  const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
  const [html, main, css] = await Promise.all([read('index.html'), read('src/main.js'), read('src/sentence-reading.css')])
  for (const id of ['read-dialogue', 'read-instructions']) {
    assert.ok(html.includes(`id="${id}" type="button"`))
    assert.ok(main.includes(`document.querySelector('#${id}')`))
  }
  assert.match(main, /const hideDialogue = \(\) => \{\s*stopDialogueAnchor\(\)\s*liquidDialogue\.hide\(\)\s*speech\.cancel\(\)/)
  assert.match(html, /src\/sentence-reading\.css/)
  assert.match(css, /prefers-reduced-motion: reduce/)
  assert.match(css, /data-phase="action".*dialogue-controls.*display: none/)
})

test('poke dialogue waits for speech before expiring, without restoring an abandoned reaction', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  const source = main.match(/const expirePoke = \(\) => \{[\s\S]*?\n\}/)[0]
  let speaking = true, finished = 0, timer
  const context = {
    reactionKind: 'poke', pokeTimer: 0,
    elements: { dialogue: { querySelector: () => speaking } },
    window: { setTimeout(callback) { timer = callback; return 1 } },
    finishPoke() { finished++ },
  }
  runInNewContext(`${source}\nexpirePoke()`, context)
  assert.equal(finished, 0)
  assert.equal(context.pokeTimer, 1)
  speaking = false
  timer()
  assert.equal(finished, 1)
  context.reactionKind = ''
  timer()
  assert.equal(finished, 1)
  assert.match(main, /setTimeout\(expirePoke, 3600\)/)
})

test('reading aloud bounces each word as the voice reaches it, in prompts and every speech bubble', async () => {
  const word = () => ({ classList: { add() {}, remove() {} } })
  const [look, the, cave, go, into] = [word(), word(), word(), word(), word()]
  // A dash has no letters, so it never got a word button of its own.
  const prompt = { dataset: { readText: 'Look — the cave!' }, querySelectorAll: () => [look, the, cave] }
  const hint = { dataset: { readText: 'Go in.' }, querySelectorAll: () => [go, into] }
  const words = spokenWords([prompt, hint])
  assert.deepEqual(words.map(({ text, start }) => [text, start]), [['Look', 0], ['the', 7], ['cave!', 11], ['Go', 17], ['in.', 20]])
  assert.deepEqual(words.map(entry => entry.element), [look, the, cave, go, into])

  const calls = [], utterances = [], listeners = []
  const pulse = { follow: list => calls.push(['follow', list.length]), start: () => calls.push(['start']), mark: index => calls.push(['mark', index]), stop: () => calls.push(['stop']) }
  const audio = { settings: { speech: true }, duck() {}, subscribe(callback) { listeners.push(callback); callback(this.settings) } }
  const win = {
    document: { hidden: false, addEventListener() {} }, addEventListener() {}, setTimeout: () => 1, clearTimeout() {},
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text } },
    speechSynthesis: { getVoices: () => [], cancel() {}, speak(value) { utterances.push(value) } },
  }
  const speech = createWordSpeech(audio, win)
  const handlers = {}, button = { classList: { add() {}, remove() {} }, setAttribute() {}, addEventListener: (key, fn) => { handlers[key] = fn } }
  attachSentenceReading([{ button, containers: [prompt, hint], label: 'Read instructions aloud' }], speech, audio, pulse)
  calls.length = 0
  handlers.click()
  assert.deepEqual(calls[0], ['follow', 5])
  utterances[0].onstart()
  utterances[0].onboundary({ name: 'word', charIndex: 11 })
  assert.deepEqual(calls.slice(-2), [['start'], ['mark', 11]])
  speech.speak('cave')
  assert.deepEqual(calls.at(-1), ['stop'], 'another reading takes over: the pulse stops')

  // The Squidly, Crab and narrator bubbles all read through the dialogue button.
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(main, /button: document\.querySelector\('#read-dialogue'\), containers: \[elements\.dialogueText\]/)
  const words2 = await readFile(new URL('../src/word-reading.js', import.meta.url), 'utf8')
  assert.match(words2, /speech\.speak\(button\.dataset\.word, button, \{ onStart: \(\) => bounceWord\(button, reduce\.matches\) \}\)/)
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8')
  assert.match(css, /\.read-word:is\(\.is-speaking, \.is-current\) \{ color: #f6d899/)
})
