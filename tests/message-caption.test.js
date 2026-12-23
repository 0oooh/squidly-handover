import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { attachMessageCaption, captionWords } from '../src/message-caption.js'
import { estimatedWordMs, wordAt } from '../src/word-pulse.js'

const setup = (reducedMotion = false) => {
  const timers = new Map()
  let nextTimer = 0
  const element = () => {
    const classes = new Set(), bounces = []
    return {
      children: [], bounces, textContent: '',
      classList: { add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name) },
      replaceChildren(...children) { this.children = children },
      append(child) { this.children.push(child) },
      animate(keyframes, options) { bounces.push(options.duration) },
    }
  }
  const win = {
    setTimeout(callback, delay) { timers.set(++nextTimer, { callback, delay }); return nextTimer },
    clearTimeout(id) { timers.delete(id) },
  }
  const copy = Object.assign(element(), { ownerDocument: { defaultView: win, createElement: () => element() } })
  const caption = element()
  const controls = attachMessageCaption({ copy, caption, reducedMotion })
  const words = () => caption.children.flatMap(sentence => sentence.children)
  const current = () => words().findIndex(word => word.classList.contains('is-current'))
  // Run the single pending timer, as the passing of time would.
  const tick = () => { const [[id, timer]] = timers; timers.delete(id); timer.callback(); return timer.delay }
  return { controls, copy, caption, words, timers, current, tick }
}

test('words keep their punctuation and map speech positions back to themselves', () => {
  const words = captionWords('Squidly goes to the cave.')
  assert.deepEqual(words.map(word => word.text), ['Squidly', 'goes', 'to', 'the', 'cave.'])
  assert.deepEqual([0, 3, 8, 12, 13, 16, 20, 24].map(index => wordAt(words, index)), [0, 0, 1, 1, 2, 3, 4, 4])
  assert.ok(estimatedWordMs('Squidly') > estimatedWordMs('to'))
  assert.ok(estimatedWordMs('cave.') > estimatedWordMs('cave'), 'a sentence end takes a breath')
})

test('the sentence replaces the prompt in place and each spoken word bounces once', () => {
  const t = setup()
  t.controls.show('Squidly goes to the cave.')
  assert.ok(t.copy.classList.contains('is-captioning'))
  assert.deepEqual(t.words().map(word => word.textContent), ['Squidly', 'goes', 'to', 'the', 'cave.'])
  assert.equal(t.current(), -1)
  t.controls.start()
  t.controls.mark(0)
  assert.equal(t.current(), 0)
  assert.deepEqual(t.words()[0].bounces, [560], 'start and the first boundary are one bounce')
  assert.equal(t.timers.size, 0, 'real word positions replace the estimate')
  t.controls.mark(8); t.controls.mark(8)
  assert.equal(t.current(), 1)
  assert.equal(t.words()[1].bounces.length, 1)
  t.controls.mark(20)
  assert.equal(t.current(), 4)
  t.controls.hide()
  assert.equal(t.copy.classList.contains('is-captioning'), false)
})

test('of several sentences only the one being said is shown', async () => {
  const t = setup()
  t.controls.show('First, we met Crab. Next, we came home.')
  assert.deepEqual(t.caption.children.map(sentence => sentence.children.map(word => word.textContent).join(' ')), ['First, we met Crab.', 'Next, we came home.'])
  t.controls.start(); t.controls.mark(20)
  assert.equal(t.current(), 4)
  const css = await readFile(new URL('../src/sentence-reading.css', import.meta.url), 'utf8')
  assert.match(css, /\.message-caption div:has\(\.is-current\), \.message-caption:not\(:has\(\.is-current\)\) div:first-child \{ opacity: 1; \}/)
})

test('a voice that reports no word positions still bounces every word at reading pace', () => {
  const t = setup()
  t.controls.show('Squidly goes to the cave.')
  t.controls.start()
  const delays = []
  for (let word = 0; word < 5; word++) { assert.equal(t.current(), word); delays.push(t.tick()) }
  assert.deepEqual(delays, ['Squidly', 'goes', 'to', 'the', 'cave.'].map(estimatedWordMs))
  assert.equal(t.timers.size, 0)
  assert.deepEqual(t.words().map(word => word.bounces.length), [1, 1, 1, 1, 1])
})

test('a silent start falls back to the estimate; stopping or re-reading leaves no timer behind', () => {
  const t = setup()
  t.controls.show('go cave')
  assert.equal(t.tick(), 700)
  assert.equal(t.current(), 0)
  t.controls.hide()
  assert.equal(t.timers.size, 0)
  t.controls.show('go cave'); t.controls.show('get light')
  assert.equal(t.timers.size, 1)
  assert.deepEqual(t.words().map(word => word.textContent), ['get', 'light'])
})

test('reduced motion highlights the word without bouncing it', async () => {
  const t = setup(true)
  t.controls.show('go cave'); t.controls.mark(3)
  assert.equal(t.current(), 1)
  assert.deepEqual(t.words()[1].bounces, [])
  const css = await readFile(new URL('../src/sentence-reading.css', import.meta.url), 'utf8')
  // The prompt keeps its box while faded, so the board below never moves.
  assert.match(css, /\.challenge-copy\.is-captioning > :not\(\.message-caption\)\s*\{[^}]*opacity: 0/)
  assert.match(css, /\.message-caption\s*\{[^}]*position: absolute; inset: 0/)
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]*\.challenge-copy > \*, \.message-caption span \{ transition: none/)
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /class="challenge-copy">[\s\S]*<div class="message-caption" id="message-caption" aria-hidden="true"><\/div>\s*<\/div>/)
})

test('a late first word report never sends the highlight backwards', () => {
  const t = setup()
  t.controls.show('Look for shelter.')
  t.controls.start()
  t.tick()
  assert.equal(t.current(), 1, 'the estimate has moved on to "for"')
  t.controls.mark(0)
  assert.equal(t.current(), 1, 'the voice reporting "Look" late does not jump back')
  assert.deepEqual(t.words().map(word => word.bounces.length), [1, 1, 0])
  t.controls.mark(5); t.controls.mark(9)
  assert.equal(t.current(), 2)
  assert.deepEqual(t.words().map(word => word.bounces.length), [1, 1, 1])
})
