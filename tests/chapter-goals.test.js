import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { attachChapterGoals, chapterGoals } from '../src/chapter-goals.js'
import { challenges, chapters } from '../src/chapter-data.js'

test('each chapter lists its practice focus and every step, ticking the solved ones', () => {
  const first = challenges.findIndex(task => task.chapterIndex === 1)
  const fresh = chapterGoals(1, first)
  assert.equal(fresh.number, 2)
  assert.equal(fresh.focus, chapters[1].practiceFocus)
  assert.deepEqual(fresh.steps.map(step => step.title), chapters[1].challenges.map(task => task.milestone))
  assert.deepEqual(fresh.steps.map(step => step.status), ['next', 'todo', 'todo', 'todo'])
  assert.deepEqual(chapterGoals(1, first + 2).steps.map(step => step.status), ['done', 'done', 'next', 'todo'])
  assert.ok(chapterGoals(1, challenges.length).steps.every(step => step.status === 'done'))
  for (const chapterIndex of chapters.keys()) assert.ok(chapterGoals(chapterIndex, 0).focus, `chapter ${chapterIndex + 1}`)
})

test('the card shows while a chapter opens and slides away once play has begun', () => {
  const timers = []
  const panel = {
    hidden: true, innerHTML: '', offsetWidth: 1,
    classList: { set: new Set(), add(...names) { names.forEach(name => this.set.add(name)) }, remove(...names) { names.forEach(name => this.set.delete(name)) },
      contains(name) { return this.set.has(name) }, toggle(name, on) { if (on) this.set.add(name); else this.set.delete(name) } },
  }
  let now = 0
  panel.ownerDocument = { defaultView: { performance: { now: () => now }, setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length }, clearTimeout() {} } }
  const goals = attachChapterGoals(panel, { getCompleted: () => 0 })
  goals.show(0)
  assert.equal(panel.hidden, false)
  assert.match(panel.innerHTML, /Chapter 1 practises/)
  assert.ok(panel.classList.set.has('is-entering') && panel.classList.set.has('is-arriving'))
  now = 1000
  goals.hide()
  assert.equal(timers.at(-1).ms, 2000, 'stays long enough for the list to land')
  timers.at(-1).fn()
  assert.ok(panel.classList.set.has('is-leaving'))
  timers.at(-1).fn()
  assert.equal(panel.hidden, true)
  // A mini-game needs the whole scene: the list leaves without waiting.
  goals.show(0)
  goals.hide(true)
  assert.equal(timers.at(-1).ms, 0)
})

test('chapter openings bring the checklist in; starting a task sends it away', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(main, /chapters\.findIndex\(chapter => chapter\.openingCutscene === name\)[\s\S]{0,80}chapterGoals\.show\(opening\)/)
  assert.match(main, /if \(shot\.title \|\| shot === transition\.shots\.at\(-1\)\) chapterGoals\.show\(/)
  assert.match(main, /const startChallenge = \(\) => \{\s*busy = false\s*const challenge = challenges\[state\.challengeIndex\]\s*\/\/[^\n]*\s*chapterGoals\.hide\(/)
  const css = await readFile(new URL('../src/chapter-goals.css', import.meta.url), 'utf8')
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]*animation: none/)
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /<aside class="chapter-goals" id="chapter-goals" aria-live="polite" hidden><\/aside>/)
  assert.match(html, /href="\.\/src\/chapter-goals\.css"/)
})

test('solving a message brings the list back to tick that step, then sends it away', async () => {
  const timers = []
  const panel = {
    hidden: true, innerHTML: '', offsetWidth: 1,
    classList: { set: new Set(), add(...names) { names.forEach(name => this.set.add(name)) }, remove(...names) { names.forEach(name => this.set.delete(name)) },
      contains(name) { return this.set.has(name) }, toggle(name, on) { if (on) this.set.add(name); else this.set.delete(name) } },
  }
  panel.ownerDocument = { defaultView: { performance: { now: () => 0 }, setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length }, clearTimeout() {} } }
  const goals = attachChapterGoals(panel, { getCompleted: () => 0 })
  const first = challenges.findIndex(task => task.chapterIndex === 1)
  goals.check(first + 1)
  assert.equal(panel.hidden, false)
  const items = panel.innerHTML.match(/<li class="[^"]*"/g)
  assert.deepEqual(items, ['<li class="is-done"', '<li class="is-done is-checking"', '<li class="is-next"', '<li class="is-todo"'])
  assert.match(panel.innerHTML, /Chapter 2 practises/)
  assert.ok(panel.classList.set.has('is-progress') && panel.classList.set.has('is-arriving'))
  assert.equal(timers.at(-1).ms, 3400, 'leaves on its own once the tick has played')
  // The last step of a chapter turns the heading into a finish line.
  goals.check(first + 3)
  assert.match(panel.innerHTML, /Chapter 2 complete!/)
  assert.ok(panel.classList.set.has('is-finished'))
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(main, /audio\.play\('success'\)\s*chapterGoals\.check\(state\.challengeIndex\)/)
  const css = await readFile(new URL('../src/chapter-goals.css', import.meta.url), 'utf8')
  assert.match(css, /li\.is-checking \.goal-check \{ animation: goal-fill/)
  assert.doesNotMatch(css, /:is\([^)]*::/, 'pseudo-elements inside :is() would void the whole rule')
})

test('the Squidly logo brings the current checklist out and puts it away again', async () => {
  const timers = []
  const panel = {
    hidden: true, innerHTML: '', offsetWidth: 1,
    classList: { set: new Set(), add(...names) { names.forEach(name => this.set.add(name)) }, remove(...names) { names.forEach(name => this.set.delete(name)) },
      contains(name) { return this.set.has(name) }, toggle(name, on) { if (on) this.set.add(name); else this.set.delete(name) } },
  }
  panel.ownerDocument = { defaultView: { performance: { now: () => 0 }, setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length }, clearTimeout() {} } }
  const first = challenges.findIndex(task => task.chapterIndex === 2)
  const goals = attachChapterGoals(panel, { getCompleted: () => first + 1 })
  const button = { attrs: {}, setAttribute(key, value) { this.attrs[key] = value }, addEventListener(_, fn) { this.click = fn } }
  goals.attachToggle(button, () => 2)
  assert.equal(button.attrs['aria-expanded'], 'false')
  button.click()
  assert.equal(panel.hidden, false)
  assert.match(panel.innerHTML, /Chapter 3 practises/)
  assert.deepEqual(panel.innerHTML.match(/<li class="[^"]*"/g).slice(0, 2), ['<li class="is-done"', '<li class="is-next"'], 'shows real progress')
  button.click()
  assert.equal(timers.at(-1).ms, 0, 'a second press closes it straight away')
  timers.at(-1).fn(); timers.at(-1).fn()
  assert.equal(panel.hidden, true)
  button.click()
  assert.equal(panel.hidden, false, 'and opens again')
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /<button class="brand" id="chapter-goals-toggle" type="button" aria-controls="chapter-goals" aria-expanded="false"/)
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(main, /chapterGoals\.attachToggle\(document\.querySelector\('#chapter-goals-toggle'\)/)
})
