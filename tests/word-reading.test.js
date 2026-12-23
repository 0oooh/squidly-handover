import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { attachWordReading, wordShift } from '../src/word-reading.js'

const setup = (words = ['Tell', 'Squidly', 'where']) => {
  const events = {}, globalEvents = {}, frames = new Map()
  let id = 0, time = 0
  const reduce = { matches: false, addEventListener() {} }
  const doc = { hidden: false, activeElement: null, addEventListener(name, callback) { globalEvents[name] = callback } }
  const win = {
    matchMedia: () => reduce,
    requestAnimationFrame(callback) { frames.set(++id, callback); return id },
    addEventListener(name, callback) { globalEvents[name] = callback },
  }
  doc.defaultView = win
  const buttons = words.map((word, index) => ({
    dataset: { word }, isConnected: true, disabled: false, focusVisible: false,
    offsetWidth: 60, offsetLeft: index * 70, offsetTop: 0,
    css: {}, style: { setProperty(name, value) { buttons[index].css[name] = value } },
    contains(node) { return node === this }, closest() { return this },
    matches(selector) { return !selector.includes(':focus-visible') || this.focusVisible },
  }))
  const container = {
    ownerDocument: doc,
    querySelectorAll: () => buttons,
    contains: button => buttons.includes(button),
    addEventListener(name, callback) { events[name] = callback },
  }
  const said = []
  attachWordReading([container], { supported: true, speak: (...args) => said.push(args) })
  const settle = () => {
    for (let i = 0; i < 300 && frames.size; i++) {
      const callbacks = [...frames.values()]; frames.clear()
      time += 16.6667; callbacks.forEach(callback => callback(time))
    }
  }
  const fire = (type, button = buttons[1], rest = {}) => events[type]({ target: button, relatedTarget: null, pointerType: 'mouse', ...rest })
  return { buttons, doc, globalEvents, settle, fire, said, reduce }
}

test('clicked word releases magnification on pointer exit even while focused', () => {
  const { buttons, doc, settle, fire, said } = setup()
  fire('pointerover'); settle()
  assert.equal(buttons[1].css['--word-hover'], 1)
  assert.equal(buttons[0].css['--word-shift'], '-3px')
  assert.equal(buttons[2].css['--word-shift'], '3px')
  doc.activeElement = buttons[1]
  fire('focusin'); fire('click'); fire('pointerout'); settle()
  assert.equal(said[0][0], 'Squidly')
  for (const button of buttons) {
    assert.equal(button.css['--word-hover'], 0)
    assert.equal(button.css['--word-shift'], '0px')
  }
})

test('keyboard focus remains visible; pointer press freezes the moving hit targets', () => {
  const { buttons, settle, fire, globalEvents } = setup()
  buttons[1].focusVisible = true
  fire('focusin'); settle()
  assert.equal(buttons[1].css['--word-hover'], 1)
  fire('pointerdown'); fire('pointerout'); settle()
  assert.equal(buttons[1].css['--word-hover'], 1)
  globalEvents.pointerup(); settle()
  assert.equal(buttons[1].css['--word-hover'], 0)
})

test('cancel, blur, hidden page and reduced motion never leave expanded words', () => {
  for (const operation of ['pointercancel', 'blur', 'hidden', 'reduce']) {
    const { buttons, doc, fire, settle, globalEvents, reduce } = setup()
    fire('pointerover'); settle()
    if (operation === 'reduce') { reduce.matches = true; fire('pointerout') }
    else if (operation === 'hidden') { doc.hidden = true; globalEvents.visibilitychange() }
    else globalEvents[operation]()
    settle()
    assert.ok(buttons.every(button => button.css['--word-hover'] === 0), operation)
  }
})

test('words on another wrapped line are not shifted', () => {
  assert.equal(wordShift({ offsetTop: 40, offsetLeft: 0 }, { offsetTop: 0, offsetLeft: 80, offsetWidth: 60 }), 0)
})

test('narration words read individually', async () => {
  const words = ['The', 'light', 'revealed', 'a', 'narrow', 'entrance']
  const { buttons, fire, said } = setup(words)
  for (const button of buttons) fire('click', button)
  assert.deepEqual(said.map(call => call[0]), words)
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(main, /attachWordReading\(\[elements\.challengePrompt, elements\.challengeHint, elements\.dialogueText\], speech\)/)
  assert.match(main, /const renderDialogueText = text => renderWords\(elements\.dialogueText, text\)/)
})
