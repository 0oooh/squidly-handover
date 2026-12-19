import { challenges, chapters } from './chapter-data.js'

// What a chapter practises, shown as a checklist while the chapter opens:
// its focus, then each step, ticked once that message has been solved.
export const chapterGoals = (chapterIndex, completedMessages) => {
  const steps = challenges.filter(task => task.chapterIndex === chapterIndex)
  const next = steps.find(task => challenges.indexOf(task) >= completedMessages)
  return {
    number: chapters[chapterIndex].number,
    focus: chapters[chapterIndex].practiceFocus,
    steps: steps.map(task => {
      const index = challenges.indexOf(task)
      return { title: task.milestone, status: index < completedMessages ? 'done' : task === next ? 'next' : 'todo' }
    }),
  }
}

const escape = text => String(text).replace(/[&<>"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character])

export const attachChapterGoals = (panel, { getCompleted, minimumMs = 3000, checkMs = 3400 } = {}) => {
  const win = panel.ownerDocument.defaultView
  const now = () => win.performance?.now() ?? Date.now()
  let shown = null, shownAt = 0, leaving = 0
  // `checking` is the challenge index being ticked off right now, if any.
  const render = (chapterIndex, completed, checking = -1) => {
    const goals = chapterGoals(chapterIndex, completed)
    const first = challenges.findIndex(task => task.chapterIndex === chapterIndex)
    const finished = goals.steps.every(step => step.status === 'done')
    panel.innerHTML = `
      <p class="chapter-goals-kicker">${finished ? `Chapter ${goals.number} complete!` : `Chapter ${goals.number} practises`}</p>
      <h2>${escape(goals.focus)}</h2>
      <ol>${goals.steps.map((step, i) => `<li class="is-${step.status}${first + i === checking ? ' is-checking' : ''}" style="--i: ${i}"><span class="goal-check" aria-hidden="true"></span><span>${escape(step.title)}</span>${step.status === 'done' ? '<span class="visually-hidden"> (done)</span>' : ''}</li>`).join('')}</ol>`
    panel.classList.toggle('is-finished', finished)
  }
  const enter = mode => {
    win.clearTimeout(leaving)
    const wasHidden = panel.hidden || panel.classList.contains('is-leaving')
    panel.classList.remove('is-leaving', 'is-entering', 'is-progress')
    panel.hidden = false
    void panel.offsetWidth
    // Slide in only when it was away; a list already on screen just updates.
    panel.classList.add(mode, ...(wasHidden ? ['is-arriving'] : []))
    if (!wasHidden) panel.classList.remove('is-arriving')
    shownAt = now()
  }
  const leave = wait => {
    win.clearTimeout(leaving)
    leaving = win.setTimeout(() => {
      panel.classList.add('is-leaving')
      leaving = win.setTimeout(() => { panel.hidden = true; panel.classList.remove('is-leaving', 'is-arriving'); shown = null }, 360)
    }, wait)
  }
  const toggles = new Set()
  const sync = () => { for (const button of toggles) button.setAttribute('aria-expanded', String(!panel.hidden && !panel.classList.contains('is-leaving'))) }
  if (win.MutationObserver) new win.MutationObserver(sync).observe(panel, { attributes: true, attributeFilter: ['hidden', 'class'] })
  return {
    // A button that brings the checklist out on demand and puts it away again.
    attachToggle(button, getChapter) {
      toggles.add(button)
      button.addEventListener('click', () => {
        if (!panel.hidden && !panel.classList.contains('is-leaving')) { leave(0); return }
        shown = null
        this.show(getChapter())
      })
      sync()
    },
    show(chapterIndex) {
      if (shown === chapterIndex && !panel.hidden && !panel.classList.contains('is-leaving')) return
      shown = chapterIndex
      render(chapterIndex, getCompleted())
      enter('is-entering')
    },
    // A message was solved: bring the list back, tick that step, then slide away.
    check(challengeIndex) {
      const task = challenges[challengeIndex]
      if (!task) return
      shown = task.chapterIndex
      render(task.chapterIndex, challengeIndex + 1, challengeIndex)
      enter('is-progress')
      leave(checkMs)
    },
    // Slide away once play starts, but never before the list has had time to
    // land; `atOnce` is for a mini-game, which needs the whole scene.
    hide(atOnce = false) {
      if (panel.hidden || shown === null) return
      leave(atOnce ? 0 : Math.max(0, minimumMs - (now() - shownAt)))
    },
  }
}
