import { journeySnapshot } from './journey-data.js'
import { stepSpring } from './spring.js'
import { attachJourneyCamera } from './journey-camera.js'
import { journeyArtwork } from './journey-art.js'
import { attachJourneyArtToggle } from './journey-dev.js'
import { createJourneyLayout } from './journey-layout.js'
import { renderJourneyPath } from './journey-path.js'
import { clinicalNotesHTML } from './clinical-notes.js'
import { attachJourneyLife } from './journey-life.js'
import { createContextMotion } from './journey-context-motion.js'

export const createMapMotion = (dialog, trigger, media) => {
  const win = dialog.ownerDocument.defaultView
  const spring = { value: 0, velocity: 0 }
  let opening = false, frame = 0, previous = 0
  const update = time => {
    if (media.matches) { spring.value = Number(opening); spring.velocity = 0 }
    else stepSpring(spring, Number(opening), previous ? (time - previous) / 1000 : 1 / 60)
    previous = time
    dialog.style.setProperty('--map-reveal', spring.value)
    if (spring.value !== Number(opening) || spring.velocity) frame = win.requestAnimationFrame(update)
    else {
      frame = previous = 0
      if (!opening) { dialog.close(); trigger.focus({ preventScroll: true }) }
    }
  }
  const schedule = () => { if (!frame) frame = win.requestAnimationFrame(update) }
  media.addEventListener('change', () => { if (dialog.open) schedule() })
  return { setOpen(open) {
    opening = open
    trigger.setAttribute('aria-expanded', String(open))
    if (open && !dialog.open) dialog.showModal()
    schedule()
  } }
}

export const attachJourneyMap = ({ game, getProgress, getCharacterImage = () => '', devMode = false, canOpen, onOpen, onChapterStart, onLessonStart }) => {
  const doc = game.ownerDocument, win = doc.defaultView
  const layout = createJourneyLayout(journeySnapshot(0, 0).stops)
  const trigger = doc.createElement('button')
  trigger.type = 'button'; trigger.className = 'journey-map-toggle'; trigger.id = 'journey-map-toggle'
  trigger.setAttribute('aria-haspopup', 'dialog'); trigger.setAttribute('aria-controls', 'journey-map'); trigger.setAttribute('aria-expanded', 'false')
  trigger.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Zm6-2v16m6-14v16"/></svg><span>Map</span>'
  game.append(trigger)
  const dialog = doc.createElement('dialog')
  dialog.id = 'journey-map'; dialog.className = 'journey-map'
  dialog.setAttribute('aria-label', 'Journey map')
  dialog.innerHTML = `<div class="journey-sheet">
    <div class="journey-viewport"><div class="journey-art" style="width:${layout.size.width}px;height:${layout.size.height}px">
      ${journeyArtwork(layout)}
      <nav class="journey-path" aria-label="Chapters and practice steps. Use left and right arrows to explore."></nav>
    </div></div>
    <div class="journey-context"><div class="journey-context-content"><small></small><h2></h2><p></p><button type="button" class="journey-intro">Play chapter intro <span aria-hidden="true">↗</span></button><button type="button" class="journey-notes" aria-controls="journey-clinical" aria-expanded="false">Clinician notes &amp; sources</button></div></div>
    <div class="journey-tools">
      <button type="button" class="journey-current" aria-label="Return to current step" title="Current step"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg></button>
      <button type="button" class="journey-overview" aria-label="Show whole map" title="Whole map" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/></svg><span>Whole map</span></button>
      <button type="button" class="journey-close" aria-label="Close map" title="Close map" autofocus><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
    </div>
    <aside class="journey-lesson" hidden><div class="journey-lesson-card"><small></small><h3></h3><p></p><button type="button" class="journey-play-step"></button><button type="button" class="journey-notes" aria-controls="journey-clinical" aria-expanded="false">Clinician notes &amp; sources</button></div></aside>
    <aside class="journey-clinical" id="journey-clinical" aria-labelledby="journey-clinical-title" hidden><div class="journey-clinical-header"><h2 id="journey-clinical-title" tabindex="-1">Clinician notes</h2><button type="button" class="journey-clinical-close" aria-label="Close clinician notes">×</button></div><div class="journey-clinical-content"></div></aside>
    <div class="journey-navigation"><button type="button" class="journey-prev" aria-label="Previous chapter"><span aria-hidden="true">←</span><span></span></button><span class="journey-navigation-hint">Drag to explore</span><button type="button" class="journey-next" aria-label="Next chapter"><span></span><span aria-hidden="true">→</span></button></div>
  </div>`
  doc.body.append(dialog)
  if (devMode) attachJourneyArtToggle(dialog, { archived: true })
  const media = win.matchMedia('(prefers-reduced-motion: reduce)')
  const motion = createMapMotion(dialog, trigger, media)
  const viewport = dialog.querySelector('.journey-viewport'), world = dialog.querySelector('.journey-art')
  const life = attachJourneyLife(dialog, viewport, layout)
  const pathRoot = dialog.querySelector('.journey-path'), popup = dialog.querySelector('.journey-lesson')
  const overviewButton = dialog.querySelector('.journey-overview')
  const previousButton = dialog.querySelector('.journey-prev'), nextButton = dialog.querySelector('.journey-next')
  const context = dialog.querySelector('.journey-context')
  const contextMotion = createContextMotion(context, media)
  const clinicalPanel = dialog.querySelector('.journey-clinical')
  const clinicalContent = dialog.querySelector('.journey-clinical-content')
  let clinicalTrigger = null
  const hideClinicalNotes = (restore = false) => {
    clinicalPanel.hidden = true
    dialog.querySelectorAll('.journey-notes').forEach(button => button.setAttribute('aria-expanded', 'false'))
    // The step popup is hidden while reading, so return to its node instead.
    if (restore) (clinicalTrigger?.closest('.journey-lesson') ? selected?.button : clinicalTrigger)?.focus({ preventScroll: true })
  }
  const showClinicalNotes = (chapterIndex, taskId, source) => {
    clinicalTrigger = source
    popup.hidden = true
    clinicalContent.innerHTML = clinicalNotesHTML(chapterIndex, taskId)
    const locationLabel = doc.createElement('p')
    locationLabel.className = 'clinical-location'
    locationLabel.textContent = `Chapter ${chapterIndex + 1}: ${taskId ? selected.title : snapshot.stops[chapterIndex].title}`
    clinicalContent.prepend(locationLabel)
    clinicalPanel.hidden = false
    clinicalPanel.scrollTop = 0
    dialog.querySelectorAll('.journey-notes').forEach(button => button.setAttribute('aria-expanded', String(button === source)))
    clinicalPanel.querySelector('h2').focus({ preventScroll: true })
    clinicalPanel.getAnimations().forEach(animation => animation.cancel())
    if (!media.matches) clinicalPanel.animate([{ opacity: 0, transform: 'translateX(12px)' }, { opacity: 1, transform: 'translateX(0)' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.25,1)' })
  }
  clinicalPanel.querySelector('button').addEventListener('click', () => hideClinicalNotes(true))
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !clinicalPanel.hidden) {
      event.preventDefault(); event.stopPropagation(); hideClinicalNotes(true)
    }
  })
  let snapshot, entries = [], selected = null, contextIndex = 0, overview = false, browsing = false
  let transform = { x: 0, y: 0, scale: 1 }, popupSize = { width: 290, height: 210 }
  const updateContext = index => {
    const changed = context.dataset.chapter && contextIndex !== index
    contextIndex = index
    const stop = snapshot.stops[index]
    contextMotion.update(() => {
      context.dataset.chapter = String(index + 1)
      context.querySelector('small').textContent = `Chapter ${index + 1}: ${stop.completed} / ${stop.total} steps`
      context.querySelector('h2').textContent = stop.title
      context.querySelector('p').textContent = stop.practiceFocus
    }, Boolean(changed))
    previousButton.disabled = index === 0
    nextButton.disabled = index === snapshot.stops.length - 1
    previousButton.lastElementChild.textContent = snapshot.stops[index - 1]?.title ?? ''
    nextButton.firstElementChild.textContent = snapshot.stops[index + 1]?.title ?? ''
  }
  const positionPopup = () => {
    if (popup.hidden || !selected) return
    const px = transform.x + selected.point.x * transform.scale
    const py = transform.y + selected.point.y * transform.scale
    const margin = 18, width = viewport.clientWidth, height = viewport.clientHeight
    const left = Math.max(margin, Math.min(width - popupSize.width - margin, px - popupSize.width / 2))
    const above = py + 64 + popupSize.height > height - 78
    const top = Math.max(12, above ? py - popupSize.height - 66 : py + 64)
    popup.style.transform = `translate(${left}px, ${top}px)`
    popup.style.setProperty('--tip-x', `${Math.max(25, Math.min(popupSize.width - 25, px - left))}px`)
    popup.dataset.above = String(above)
    popup.style.visibility = px < 0 || px > width || py < 70 || py > height - 70 ? 'hidden' : 'visible'
  }
  const camera = attachJourneyCamera(world, viewport, media, { layout, onPaint: value => {
    transform = value
    life.paint(value)
    positionPopup()
    if (browsing && snapshot) {
      const center = (viewport.clientWidth / 2 - value.x) / value.scale
      const nearest = layout.sections.reduce((best, section) => Math.abs(section.center.x - center) < Math.abs(best.center.x - center) ? section : best)
      if (nearest.index !== contextIndex) updateContext(nearest.index)
    }
  } })
  const setView = whole => {
    overview = whole
    dialog.dataset.view = whole ? 'whole' : 'chapter'
    overviewButton.setAttribute('aria-pressed', String(whole))
    overviewButton.setAttribute('aria-label', whole ? 'Return to selected chapter' : 'Show whole map')
    overviewButton.querySelector('span').textContent = whole ? 'Back to chapter' : 'Whole map'
    entries.forEach(entry => { if (entry.kind === 'lesson') entry.button.tabIndex = whole ? -1 : entry === selected ? 0 : -1 })
  }
  const select = (entry, move = true, showPopup = true) => {
    if (!entry) return
    hideClinicalNotes()
    selected = entry; browsing = false
    setView(false)
    entries.forEach(item => {
      item.button.setAttribute('aria-pressed', String(item === entry))
      item.button.tabIndex = item === entry ? 0 : -1
    })
    dialog.querySelectorAll('.map-landmark').forEach((landmark, i) => { landmark.dataset.selected = String(i === entry.chapterIndex) })
    updateContext(entry.chapterIndex)
    popup.hidden = entry.kind !== 'lesson' || !showPopup
    if (!popup.hidden) {
      popup.dataset.chapter = String(entry.chapterIndex + 1)
      popup.querySelector('small').textContent = `Step ${entry.stepIndex + 1} / ${snapshot.stops[entry.chapterIndex].total}, ${entry.status === 'complete' ? 'completed' : 'practice'}`
      popup.querySelector('h3').textContent = entry.title
      popup.querySelector('p').textContent = entry.practice
      popup.querySelector('.journey-play-step').textContent = entry.status === 'complete' ? 'Replay this step' : 'Play this step'
      popupSize = { width: popup.offsetWidth, height: popup.offsetHeight }
      popup.firstElementChild.getAnimations().forEach(animation => animation.cancel())
      if (!media.matches) popup.firstElementChild.animate([{ opacity: 0, transform: 'translateY(8px) scale(.96)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.25,1)' })
      positionPopup()
    }
    if (move) {
      if (entry.kind === 'chapter') camera.focus(entry.chapterIndex)
      else camera.focusLesson(entry.point, entry.chapterIndex)
    }
  }
  const chapterEntry = index => entries.find(entry => entry.kind === 'chapter' && entry.index === index)
  let pendingDestination = null
  const close = () => motion.setOpen(false)
  const start = destination => {
    if (!destination || pendingDestination) return
    pendingDestination = { kind: destination.kind, index: destination.index }
    close()
  }
  popup.querySelector('.journey-play-step').addEventListener('click', () => start(selected))
  context.querySelector('.journey-intro').addEventListener('click', () => start(chapterEntry(contextIndex)))
  popup.querySelector('.journey-notes').addEventListener('click', event => showClinicalNotes(selected.chapterIndex, selected.id, event.currentTarget))
  context.querySelector('.journey-notes').addEventListener('click', event => showClinicalNotes(contextIndex, null, event.currentTarget))
  overviewButton.addEventListener('click', () => {
    hideClinicalNotes(); popup.hidden = true; browsing = false
    if (overview) select(chapterEntry(contextIndex))
    else { setView(true); camera.showAll(); entries.filter(entry => entry.kind === 'chapter').forEach(entry => { entry.button.tabIndex = 0 }) }
  })
  dialog.querySelector('.journey-current').addEventListener('click', () => {
    select(entries.find(entry => entry.kind === 'lesson' && entry.status === 'current') ?? chapterEntry(snapshot.current))
  })
  previousButton.addEventListener('click', () => select(chapterEntry(contextIndex - 1)))
  nextButton.addEventListener('click', () => select(chapterEntry(contextIndex + 1)))
  dialog.querySelector('.journey-close').addEventListener('click', close)
  dialog.addEventListener('cancel', event => { event.preventDefault(); if (!clinicalPanel.hidden) hideClinicalNotes(true); else close() })
  dialog.addEventListener('close', () => {
    contextMotion.reset()
    delete context.dataset.chapter
    camera.stop(); popup.hidden = true; hideClinicalNotes()
    delete game.dataset.mapOpen
    const destination = pendingDestination
    pendingDestination = null
    if (destination?.kind === 'chapter') onChapterStart?.(destination.index)
    if (destination?.kind === 'lesson') onLessonStart?.(destination.index)
  })
  pathRoot.addEventListener('pointerdown', event => { if (event.target.closest('button')) event.preventDefault() })
  pathRoot.addEventListener('keydown', event => {
    const index = entries.findIndex(entry => entry.button === event.target)
    if (index < 0) return
    const offset = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!offset) return
    event.preventDefault()
    const candidates = overview ? entries.filter(entry => entry.kind === 'chapter') : entries
    const current = candidates.indexOf(entries[index])
    const next = candidates[Math.max(0, Math.min(candidates.length - 1, current + offset))]
    select(next); next.button.focus({ preventScroll: true })
  })
  let drag = null, suppressClickUntil = 0
  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0 || overview) return
    drag = { id: event.pointerId, start: event.clientX, x: event.clientX, time: event.timeStamp, velocity: 0, moving: false }
  })
  viewport.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return
    if (!drag.moving && Math.abs(event.clientX - drag.start) < 6) return
    if (!drag.moving) {
      drag.moving = true; browsing = true; popup.hidden = true; hideClinicalNotes()
      viewport.setPointerCapture(event.pointerId)
      viewport.dataset.dragging = 'true'
      camera.beginPan()
    }
    const delta = event.clientX - drag.x, elapsed = Math.max(8, event.timeStamp - drag.time)
    drag.velocity = drag.velocity * .35 + delta / elapsed * 1000 * .65
    drag.x = event.clientX; drag.time = event.timeStamp
    camera.panBy(delta, true)
  })
  const endDrag = event => {
    if (!drag || drag.id !== event.pointerId) return
    if (drag.moving) {
      suppressClickUntil = performance.now() + 180
      camera.endPan(event.type === 'pointercancel' || event.timeStamp - drag.time > 90 ? 0 : drag.velocity)
      if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId)
    }
    drag = null; delete viewport.dataset.dragging
  }
  viewport.addEventListener('pointerup', endDrag)
  viewport.addEventListener('pointercancel', endDrag)
  viewport.addEventListener('click', event => {
    if (performance.now() < suppressClickUntil) { event.preventDefault(); event.stopPropagation() }
  }, true)
  viewport.addEventListener('wheel', event => {
    if (event.ctrlKey) return
    hideClinicalNotes()
    event.preventDefault()
    if (overview) { select(chapterEntry(contextIndex)); return }
    if (!browsing) { camera.beginPan(); browsing = true }
    popup.hidden = true
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
    camera.panBy(-delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientWidth : 1))
  }, { passive: false })
  win.addEventListener('resize', () => {
    if (!popup.hidden) { popupSize = { width: popup.offsetWidth, height: popup.offsetHeight }; positionPopup() }
  })
  trigger.addEventListener('click', () => {
    if (!canOpen()) return
    onOpen()
    const progress = getProgress()
    snapshot = journeySnapshot(progress.challengeIndex, progress.completedMessages, progress.closingCutscene)
    entries = renderJourneyPath(pathRoot, snapshot, { layout, onSelect: select, getCharacterImage })
    game.dataset.mapOpen = 'true'
    motion.setOpen(true)
    select(chapterEntry(snapshot.current), false)
    camera.open(snapshot.current)
  })
  return { close }
}
