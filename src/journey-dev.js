import { journeyArtBounds } from './journey-data.js'

// Local, opt-in art comparison. Normal play never requests the archived bitmap.
export const journeyDevEnabled = location =>
  ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  && new URLSearchParams(location.search).get('dev') === '1'

export const attachJourneyArtToggle = (dialog, { archived = false } = {}) => {
  const doc = dialog.ownerDocument
  const controls = doc.createElement('fieldset')
  controls.className = 'journey-dev'
  controls.innerHTML = `<legend>DEV: map art</legend>
    <label><input type="radio" name="journey-art" value="vector" checked>Vector</label>
    <label><input type="radio" name="journey-art" value="paper">${archived ? 'Archived paper' : 'Paper'}</label>
    <span role="status"></span>`
  dialog.append(controls)
  let paper, detail, request = 0
  controls.addEventListener('change', async event => {
    const current = ++request
    const status = controls.querySelector('[role="status"]')
    status.textContent = ''
    if (event.target.value !== 'paper') { dialog.dataset.art = 'vector'; return }
    if (!paper) {
      paper = doc.createElement('img')
      paper.className = 'journey-paper'
      paper.alt = ''
      paper.draggable = false
      const { left, top, width, height } = journeyArtBounds
      if (!archived) Object.assign(paper.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` })
      paper.src = './art/journey-paper-expanded-v3.webp'
      // Keep the original full-resolution landmarks over the extended scenery.
      // Only the outer paper edge is blended away, not stretched to fill a screen.
      detail = doc.createElement('img')
      detail.className = 'journey-paper-detail'
      detail.alt = ''
      detail.draggable = false
      detail.src = './art/journey-map-v1.webp'
      if (archived) {
        const archive = doc.createElement('div')
        archive.className = 'journey-paper-archive'
        archive.setAttribute('aria-label', 'Archived paper artwork comparison')
        archive.append(paper, detail)
        dialog.append(archive)
      } else {
        dialog.querySelector('.journey-art').prepend(detail)
        dialog.querySelector('.journey-art').prepend(paper)
      }
    }
    try {
      await Promise.all([paper.decode(), detail.decode()])
      if (current === request) dialog.dataset.art = 'paper'
    } catch {
      if (current !== request) return
      controls.querySelector('[value="vector"]').checked = true
      dialog.dataset.art = 'vector'
      status.textContent = 'Paper image unavailable'
    }
  })
}
