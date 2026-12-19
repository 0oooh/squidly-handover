import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { createGameFocus, isFreePress } from '../src/game-focus.js'

const setup = () => {
  const handlers = {}, moved = []
  const doc = {
    activeElement: null, hidden: false, focused: true, overlay: false,
    addEventListener(type, handler, capture) { handlers[type] = handler; assert.equal(capture, true) },
    hasFocus() { return this.focused },
    querySelector() { return this.overlay },
  }
  const button = (id, disabled = false) => ({
    dataset: { cardId: id }, disabled, hidden: false,
    closest() { return this.hidden },
    focus(options) { assert.equal(options.preventScroll, true); doc.activeElement = this; moved.push(id) },
  })
  const grid = { buttons: [], querySelectorAll() { return this.buttons } }
  const messageSlots = { buttons: [], contains(element) { return this.buttons.includes(element) } }
  const game = { ownerDocument: doc, inert: false }, doButton = button('do', true)
  const focus = createGameFocus({ game, grid, messageSlots, doButton })
  const rebuild = (ids, selected = []) => { grid.buttons = ids.map(id => button(id, selected.includes(id))) }
  const key = value => handlers.keydown({ key: value })
  rebuild(['go', 'cave', 'stop', 'water'])
  return { doc, game, grid, messageSlots, doButton, focus, button, rebuild, key, moved, handlers }
}

test('keyboard selection survives a DOM rebuild and moves to the next available card', () => {
  const t = setup()
  t.key('Tab')
  t.doc.activeElement = t.grid.buttons[0]
  const restore = t.focus.preserveCards()
  t.rebuild(['go', 'cave', 'stop', 'water'], ['go'])
  t.doc.activeElement = null // The old focused button was removed.
  restore()
  assert.equal(t.doc.activeElement, t.grid.buttons[1])
  assert.deepEqual(t.moved, ['cave'])
})

test('selection at the end of the grid wraps, skipping unavailable cards', () => {
  const t = setup()
  t.key('Enter')
  t.doc.activeElement = t.grid.buttons[3]
  const restore = t.focus.preserveCards()
  t.rebuild(['go', 'cave', 'stop', 'water'], ['go', 'water'])
  restore()
  assert.equal(t.doc.activeElement, t.grid.buttons[1])
})

test('a full message focuses Do it; removing a word returns to its grid card', () => {
  const t = setup()
  t.key(' ')
  t.doc.activeElement = t.grid.buttons[1]
  const restoreSelection = t.focus.preserveCards()
  t.rebuild(['go', 'cave', 'stop', 'water'], ['go', 'cave'])
  t.doButton.disabled = false
  restoreSelection()
  assert.equal(t.doc.activeElement, t.doButton)
  const slot = t.button('go')
  t.messageSlots.buttons = [slot]
  t.doc.activeElement = slot
  const restoreRemoval = t.focus.preserveCards()
  t.rebuild(['go', 'cave', 'stop', 'water'], ['cave'])
  t.doButton.disabled = true
  t.messageSlots.buttons = []
  restoreRemoval()
  assert.equal(t.doc.activeElement, t.grid.buttons[0])
})

test('unrelated focus is not changed by a card rebuild', () => {
  const t = setup()
  t.key('Tab')
  const word = t.button('read-word')
  t.doc.activeElement = word
  t.focus.preserveCards()()
  assert.equal(t.doc.activeElement, word)
  assert.deepEqual(t.moved, [])
})

test('pointer input keeps its original behaviour and does not trigger focus routing', () => {
  const t = setup()
  t.key('Tab')
  t.handlers.pointerdown({ pointerType: 'touch' })
  t.doc.activeElement = t.grid.buttons[0]
  const restore = t.focus.preserveCards()
  t.rebuild(['go', 'cave', 'stop', 'water'], ['go'])
  restore()
  t.focus.move(t.button('continue'))
  assert.deepEqual(t.moved, [])
})

test('scene focus is blocked by menus, modals, hidden pages and non-interactive targets', () => {
  const t = setup(), target = t.button('continue')
  t.key('Tab')
  for (const [object, property, value] of [
    [t.doc, 'overlay', true], [t.doc, 'hidden', true], [t.doc, 'focused', false],
    [t.game, 'inert', true], [target, 'hidden', true], [target, 'disabled', true],
  ]) {
    const previous = object[property]
    object[property] = value
    t.focus.move(target)
    assert.deepEqual(t.moved, [])
    object[property] = previous
  }
  t.focus.move(target)
  assert.deepEqual(t.moved, ['continue'])
})

test('browser shortcuts do not turn pointer play into keyboard play', () => {
  const t = setup()
  t.handlers.keydown({ key: 'ArrowLeft', metaKey: true })
  t.focus.move(t.button('continue'))
  assert.deepEqual(t.moved, [])
})

test('held Enter cannot cascade through cards and submission; volume arrow keys are untouched', () => {
  const t = setup()
  let prevented = 0
  const event = { key: 'Enter', repeat: true, target: { matches: () => true }, preventDefault() { prevented++ } }
  t.handlers.keydown(event)
  assert.equal(prevented, 1)
  t.handlers.keydown({ ...event, repeat: false })
  t.handlers.keydown({ ...event, key: 'ArrowRight' })
  t.handlers.keydown({ ...event, target: { matches: () => false } })
  assert.equal(prevented, 1)
})

test('Enter or Space is free to mean "go on" only while no control has the focus to answer it', () => {
  const press = (key, control = null, more = {}) => isFreePress({ key, target: { closest: () => control }, ...more })
  assert.ok(press('Enter') && press(' '))
  assert.equal(press(' ', {}), false, 'a button, a link or a field in focus answers its own key')
  assert.equal(press('Enter', null, { repeat: true }), false, 'a held key')
  assert.equal(press(' ', null, { defaultPrevented: true }), false, 'a key something else has answered')
  assert.equal(press('Enter', null, { metaKey: true }), false)
  assert.equal(press('ArrowRight'), false)
})

test('a line of dialogue goes on with a free Enter or Space, but not under the menu or the map', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  const keys = main.slice(main.indexOf("elements.continueButton.addEventListener('click', advanceCutsceneBeat)"), main.indexOf("elements.skipButton.addEventListener('click'"))
  assert.match(keys, /document\.addEventListener\('keydown', event => \{/)
  assert.match(keys, /!isFreePress\(event\) \|\| elements\.dialogue\.hidden \|\| elements\.continueButton\.hidden \|\| elements\.game\.inert/)
  assert.match(keys, /document\.querySelector\('dialog\[open\], #game-menu-panel:not\(\[hidden\]\)'\)\) return/)
  // The arrow's own click, so the key does exactly what the arrow does, and never also what is in focus.
  assert.match(keys, /event\.preventDefault\(\)\n\s+elements\.continueButton\.click\(\)/)
})

test('touch release commits, but cancellation or an unrelated pointer never places a card', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  const source = main.match(/const finishTouchDrag = event => \{[\s\S]*?\n\}/)[0]
  for (const type of ['pointerup', 'pointercancel', 'unrelated']) {
    let dropped = 0, removed = 0, cleared = 0
    const context = {
      touchDrag: { pointerId: 1, cardId: 'go', ghost: { remove() { removed++ } }, target: { dataset: { slotIndex: '0' } } },
      suppressCardClickUntil: Infinity,
      performance: { now: () => 100 },
      dropCardAt(card, slot) { assert.equal(card, 'go'); assert.equal(slot, 0); dropped++ },
      clearDropTarget() { cleared++ },
      event: { type, pointerId: type === 'unrelated' ? 2 : 1, preventDefault() {} },
    }
    runInNewContext(`${source}\nfinishTouchDrag(event)`, context)
    assert.equal(dropped, type === 'pointerup' ? 1 : 0)
    assert.equal(removed, type === 'unrelated' ? 0 : 1)
    assert.equal(cleared, type === 'unrelated' ? 0 : 1)
    if (type !== 'unrelated') {
      assert.equal(context.touchDrag, null)
      assert.equal(context.suppressCardClickUntil, 450)
    }
  }
})

test('card updates announce the actual empty slot after removal, and restore focus after rebuilding', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  const source = main.match(/const renderChallenge = [\s\S]*?\n\}/)[0]
  for (const [message, expected] of [
    [[null, 'cave'], 'Drag or select word 1 of 2.'],
    [['go', null], 'Drag or select word 2 of 2.'],
    [['go', 'cave'], 'Message ready. Make Squidly do it.'],
  ]) {
    const calls = []
    const context = {
      busy: false, state: { challengeIndex: 0, message },
      challenges: [{ chapterStep: 0, target: ['go', 'cave'], cardIds: ['go', 'cave'] }],
      gameFocus: { preserveCards() { calls.push('capture'); return () => calls.push('restore') } },
      messageTools: { sync() {} },
      clearReactions() {}, updateChapterHeader() {}, setScene() {}, renderWords() {},
      messageIsFull: state => state.message.every(Boolean),
      renderMessage() { calls.push('slots') }, renderGrid() { calls.push('grid') },
      mascot: { getState: () => ({ animationKey: 'listening' }) },
      elements: { game: { dataset: {} }, messageHud: {}, challengeNumber: {}, cellCount: {}, doButton: {}, status: {} },
    }
    runInNewContext(`${source}\nrenderChallenge()`, context)
    assert.equal(context.elements.status.textContent, expected)
    assert.deepEqual(calls, ['capture', 'slots', 'grid', 'restore'])
  }
})

test('the game connects focus preservation, retry and scene transitions without replacing drag controls', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(main, /const restoreFocus = gameFocus.preserveCards\(\)/)
  assert.match(main, /renderGrid\(\)\s*restoreFocus\(\)/)
  assert.match(main, /gameFocus.move\(elements.continueButton\)/)
  assert.match(main, /gameFocus.move\(elements.messageSlots.querySelector\('\.is-wrong button'\)/)
  assert.match(main, /gameFocus.move\(elements.skipButton\)/)
  assert.match(main, /gameFocus.move\(elements.replay\)/)
  assert.match(main, /button.dataset.cardId = card.id/g)
  assert.match(main, /Check this word\./)
  assert.match(main, /element.draggable = true/)
  assert.match(main, /ghost.setAttribute\('aria-hidden', 'true'\)/)
  assert.match(main, /ghost.tabIndex = -1/)
  for (const name of ['showRetry', 'showCutsceneBeat']) {
    const renderOnly = main.match(new RegExp(`const ${name} = [\\s\\S]*?\\n\\}`))[0]
    assert.doesNotMatch(renderOnly, /gameFocus.move/)
  }
  assert.match(main, /if \(dialogueHadFocus\) gameFocus.move\(elements.mascotHost\)/)
  assert.match(main, /const next = addCard\(state, card.id\)\s*if \(next === state\) return/)
})
