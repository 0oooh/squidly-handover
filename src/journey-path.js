import { lessonTrail } from './journey-layout.js'

const icons = {
  cave: '<path d="M5 36V23Q5 7 24 7t19 16v13H5Z"/><path d="M16 36V25q0-8 8-8t8 8v11"/>',
  light: '<circle cx="24" cy="19" r="9"/><path d="M19 28v7h10v-7M20 39h8M24 3v5M7 18l5 1M36 19l5-1"/>',
  rock: '<path d="m6 31 8-16 14-5 14 12-4 14H11Z"/><path d="m14 15 8 11-11 10m17-26-6 16 16 10"/>',
  go: '<path d="M7 24h33M28 12l12 12-12 12"/>',
  no: '<path d="m12 12 24 24m0-24L12 36"/>',
  ask: '<path d="M8 9h32v24H23l-11 8v-8H8Z"/><path d="M20 18q0-5 5-5t5 5q0 4-5 5m0 5v.1"/>',
  pipes: '<rect x="6" y="6" width="36" height="36" rx="6"/><path d="M6 18h12v12h12V18h12M24 30v12"/>',
  current: '<path d="M5 15c7-7 12-7 19 0s12 7 19 0M5 31c7-7 12-7 19 0s12 7 19 0"/>',
  shell: '<path d="M24 7C14 7 5 17 5 28l13 12h12l13-12C43 17 34 7 24 7ZM24 8v31M12 15l9 24m15-24-9 24"/>',
  gate: '<path d="M7 40V13h6v27m22 0V13h6v27M13 17q11-10 22 0v19H13Zm7-3v22m8-22v22"/>',
  hand: '<path d="M17 26V10q0-5 5-5t5 5v11l9 2q6 1 5 7l-3 12H21L9 30q-4-5 1-7l7 3Z"/>',
  compass: '<circle cx="24" cy="24" r="18"/><path d="m30 14-3 13-13 7 7-13 9-7Z"/>',
  place: '<path d="M8 36h32M12 30h24V18H12Zm12-25v9m-5-5 5 5 5-5"/>',
  heart: '<path d="M24 39 7 23C-2 11 15 1 24 14 33 1 50 11 41 23L24 39Z"/>',
  sequence: '<path d="M5 7h14v14H5ZM29 27h14v14H29ZM26 12h10v10m-5-5 5 5 5-5M12 28v8h10"/>',
  home: '<path d="m4 23 20-17 20 17M10 21v21h28V21M20 42V29h8v13"/>',
  story: '<path d="M24 12Q14 5 5 10v28q9-5 19 2 10-7 19-2V10q-9-5-19 2v28M11 18h7m-7 7h7m12-7h7m-7 7h7"/>',
}
const lessons = {
  'find-cave': ['Find shelter', 'cave'], 'get-light': ['Find a light', 'light'],
  'move-rock': ['Clear the way', 'rock'], 'enter-cave': ['Go inside', 'go'],
  'ask-crab-for-help': ['Ask for help', 'ask'], 'reject-anchor': ['Say no', 'no'],
  'request-light': ['Ask for the light', 'light'], 'open-echo-gate': ['Open the gate', 'pipes'],
  'touch-compass-shell': ['Wake the shell', 'hand'], 'shell-pictures': ['Match the pairs', 'shell'],
  'get-compass': ['Get the compass', 'compass'], 'use-compass': ['Find the way', 'compass'],
  'align-compass': ['Place the compass', 'place'], 'understand-crab': ['How does Crab feel?', 'heart'],
  'offer-help': ['Offer help', 'ask'], 'plan-tide-crossing': ['First, then…', 'sequence'],
  'reef-passage': ['Through the reef', 'current'], 'return-home': ['Go home', 'home'],
  'story-character': ['Who was there?', 'story'], 'story-problem': ['What happened?', 'story'],
  'story-feeling': ['How did it feel?', 'heart'], 'story-route': ['Remember the route', 'sequence'],
  'story-help': ['Helping a friend', 'ask'], 'story-ending': ['Tell the ending', 'home'],
}
const nodeIcon = key => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key] ?? icons.story}</svg>`
// The circle and its check are one drawing, so that no text size or font moves the check off the circle.
const doneBadge = '<svg class="journey-done" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12"/><path d="M6.9 12.3 10.4 15.8 17.1 8.4"/></svg>'

export const renderJourneyPath = (root, snapshot, { layout, onSelect, getCharacterImage = () => '' }) => {
  const doc = root.ownerDocument
  root.replaceChildren()
  const entries = []
  const trail = doc.createElement('div')
  trail.className = 'journey-trails'
  trail.innerHTML = `<svg viewBox="0 0 ${layout.size.width} ${layout.size.height}" aria-hidden="true"></svg>`
  const svg = trail.firstElementChild
  root.append(trail)
  const addTrail = (points, complete, chapter) => {
    lessonTrail(points).forEach(d => {
      const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path')
      path.setAttribute('d', d)
      path.setAttribute('class', `journey-trail${complete ? ' is-travelled' : ''}`)
      path.dataset.chapter = String(chapter + 1)
      svg.append(path)
    })
  }
  layout.sections.forEach((section, chapterIndex) => {
    const stop = snapshot.stops[chapterIndex]
    const unit = doc.createElement('section')
    unit.className = 'journey-section'
    unit.dataset.chapter = String(stop.number)
    unit.setAttribute('aria-label', stop.title)
    const landmark = doc.createElement('button')
    landmark.type = 'button'
    landmark.className = 'journey-chapter'
    landmark.style.left = `${section.landmark.x}px`
    landmark.style.top = `${section.landmark.y}px`
    landmark.dataset.status = stop.status
    landmark.innerHTML = `<span class="journey-chapter-label"><small>Chapter ${stop.number}</small><strong></strong><span></span></span>`
    landmark.querySelector('strong').textContent = stop.title
    landmark.querySelector('.journey-chapter-label > span').textContent = `${stop.completed} / ${stop.total} steps`
    const chapter = { kind: 'chapter', index: chapterIndex, chapterIndex, point: section.center,
      title: stop.title, practice: stop.practiceFocus, summary: stop.summary, completed: stop.completed, total: stop.total, button: landmark }
    landmark.setAttribute('aria-label', `Chapter ${stop.number}. ${stop.title}. ${stop.completed} of ${stop.total} steps complete. Explore chapter.`)
    landmark.addEventListener('click', () => onSelect(chapter))
    entries.push(chapter)
    unit.append(landmark)

    if (chapterIndex) {
      const previous = layout.sections[chapterIndex - 1].lessons.at(-1)
      addTrail([previous, { x: section.landmark.x - 110, y: section.landmark.y + 18 }], stop.status !== 'ahead', chapterIndex)
    }
    let previous = { x: section.landmark.x + 100, y: section.landmark.y + 20 }
    section.lessons.forEach((position, stepIndex) => {
      const step = stop.milestones[stepIndex]
      const title = step.title
      const icon = lessons[step.id]?.[1] ?? 'story'
      addTrail([previous, position], step.status === 'complete', chapterIndex)
      previous = position
      const item = doc.createElement('div')
      item.className = 'journey-step'
      item.style.left = `${position.x}px`
      item.style.top = `${position.y}px`
      item.dataset.status = step.status
      const button = doc.createElement('button')
      button.type = 'button'
      button.className = 'journey-node'
      button.innerHTML = nodeIcon(icon) + (step.status === 'complete' ? doneBadge : '')
      button.setAttribute('aria-label', `${title}. ${step.status === 'complete' ? 'Completed' : step.status === 'current' ? 'Current step' : 'Upcoming step'}.`)
      if (step.status === 'current') button.setAttribute('aria-current', 'step')
      const label = doc.createElement('span')
      label.className = 'journey-node-label'
      label.textContent = title
      const entry = { kind: 'lesson', id: step.id, index: step.challengeIndex, chapterIndex, stepIndex,
        point: position, title, practice: step.practice, status: step.status, button }
      button.addEventListener('click', () => onSelect(entry))
      entries.push(entry)
      item.append(button, label)
      if (step.status === 'current') {
        const source = getCharacterImage()
        if (source) {
          const character = doc.createElement('img')
          character.className = 'journey-traveller'
          character.src = source; character.alt = ''; character.draggable = false
          item.append(character)
        }
      }
      unit.append(item)
    })
    root.append(unit)
  })
  return entries
}
