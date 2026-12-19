import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { attachMessageTools, clearMessage } from '../src/message-tools.js'

const setup = () => {
  const button = () => ({ disabled: true, textContent: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = v }, addEventListener(_, fn) { this.click = fn } })
  const read = button(), clear = button(), preview = { textContent: '' }
  let state = { challengeIndex: 2, attempts: 3, cardIds: ['go', 'cave'], message: ['go', null, 'cave'] }, editable = true, listener, audioListener
  const spoken = [], captions = []
  const caption = { show: text => captions.push(['show', text]), hide: () => captions.push(['hide']), start() {}, mark() {} }
  const audio = { settings: { speech: true }, subscribe(fn) { audioListener = fn; fn() } }
  const speech = {
    supported: true,
    subscribe(fn) { listener = fn; fn(null) },
    cancel() { listener(null) },
    speak(text, element, options) { spoken.push(text); this.options = options; listener(element) },
  }
  const tools = attachMessageTools({ read, clear, preview, caption, speech, audio, getState: () => state, canEdit: () => editable, onEdit: next => { state = next } })
  return { read, clear, preview, speech, audio, spoken, captions, caption, tools, state: () => state, lock() { editable = false; tools.sync() }, off() { audio.settings.speech = false; speech.cancel(); audioListener() } }
}

test('there is no Delete control: a chosen card removes itself, Clear all empties the row', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.doesNotMatch(html, /delete-message-word|>Delete</)
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(main, /state = removeCard\(state, index\)/)
  const row = html.slice(html.indexOf('class="message-row"'), html.indexOf('class="choice-heading"'))
  // Help before the slots, actions after them: two buttons either side.
  assert.deepEqual([...row.matchAll(/id="(message-hint|speak-message|message-slots|do-button|clear-message)"/g)].map(match => match[1]),
    ['message-hint', 'speak-message', 'message-slots', 'do-button', 'clear-message'])
  assert.equal(row.match(/class="message-tools"/g).length, 2)
})

test('clear keeps the slot count, board and progress, and disables all tools on an empty message', () => {
  const t = setup(), before = structuredClone(t.state())
  t.clear.click()
  assert.deepEqual(t.state().message, [null, null, null])
  assert.deepEqual({ ...t.state(), message: before.message }, before)
  assert.equal(t.preview.textContent, 'Build your message.')
  assert.ok(t.read.disabled && t.clear.disabled)
  assert.equal(clearMessage(t.state()), t.state())
})

test('Speak reads the selected message, toggles stop and cancels when edited', () => {
  const t = setup()
  t.read.click()
  assert.deepEqual(t.spoken, ['go cave'])
  assert.equal(t.preview.textContent, t.spoken[0])
  assert.equal(t.read.textContent, 'Stop')
  t.read.click()
  assert.equal(t.read.textContent, 'Speak')
  t.read.click()
  t.clear.click()
  assert.equal(t.read.textContent, 'Speak')
  assert.equal(t.read.disabled, true)
})

test('Speak captions exactly what it reads and gives the prompt back when it stops', () => {
  const t = setup()
  assert.deepEqual(t.captions, [['hide']])
  t.read.click()
  assert.deepEqual(t.captions.at(-1), ['show', 'go cave'])
  assert.equal(t.speech.options.onStart, t.caption.start)
  assert.equal(t.speech.options.onBoundary, t.caption.mark)
  t.read.click()
  assert.deepEqual(t.captions.at(-1), ['hide'])
  // A reading that never begins (speech off) never shows a caption.
  t.off()
  t.read.click()
  assert.deepEqual(t.captions.filter(([kind]) => kind === 'show').length, 1)
})

test('speech off affects reading only; locked gameplay rejects all tool actions', () => {
  const t = setup()
  t.off()
  assert.equal(t.read.disabled, true)
  assert.equal(t.clear.disabled, false)
  t.read.click()
  assert.deepEqual(t.spoken, [])
  t.lock()
  const before = t.state()
  t.clear.click()
  assert.equal(t.state(), before)
  assert.ok(t.read.disabled && t.clear.disabled)
})

test('round Speak button updates only its label and preserves its icon children', () => {
  const t = setup(), label = { textContent: '' }
  t.read.querySelector = selector => selector === '[data-tool-label]' ? label : null
  t.read.textContent = 'icon children retained'
  t.tools.sync()
  assert.equal(label.textContent, 'Speak')
  t.read.click()
  assert.equal(label.textContent, 'Stop')
  assert.equal(t.read.attrs['data-reading'], 'true')
  assert.equal(t.read.textContent, 'icon children retained')
  t.read.click()
  assert.equal(label.textContent, 'Speak')
  assert.equal(t.read.attrs['data-reading'], 'false')
})
