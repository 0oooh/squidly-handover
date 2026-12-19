// Decode the opening plate before playing its entrance; fonts may fall back.
// Read the actual CSS source so the title screen cannot drift from game art.
export const prepareOpening = async game => {
  const doc = game.ownerDocument, win = doc.defaultView
  const plates = ['.background', '.home-reef-background', '.opening-ocean-background', '.cutscene-canopy-background'].map(selector => {
    const background = win.getComputedStyle(game.querySelector(selector)).backgroundImage
    const url = background.match(/^url\(["']?(.*?)["']?\)$/)?.[1]
    if (!url) throw new Error('Opening background is missing')
    const image = new win.Image()
    image.src = url
    return image.decode()
  })
  await Promise.all([...plates, doc.fonts?.ready])
}

export const attachStartScreen = ({ screen, button, status, game, prepare, unlock, start }) => {
  const win = game.ownerDocument.defaultView
  let state = 'loading'
  const load = async () => {
    state = 'loading'
    button.disabled = true
    status.textContent = 'Getting ready…'
    try {
      await prepare()
      state = 'ready'
      status.textContent = ''
      button.setAttribute('aria-label', 'Start game')
    } catch {
      state = 'error'
      status.textContent = 'Couldn’t load the scene. Tap to try again.'
      button.setAttribute('aria-label', 'Retry loading')
    }
    button.disabled = false
  }
  button.addEventListener('click', () => {
    if (state === 'error') { load(); return }
    if (state !== 'ready') return
    state = 'leaving'
    // Stay inside this user gesture; do not wait for the visual dissolve first.
    unlock()
    button.disabled = true
    const duration = win.matchMedia('(prefers-reduced-motion: reduce)').matches ? 160 : 900
    screen.style.setProperty('--start-reveal-duration', `${duration}ms`)
    screen.dataset.state = 'leaving'
    win.setTimeout(() => {
      start()
      game.inert = false
      screen.hidden = true
      state = 'started'
      game.querySelector(game.dataset?.phase === 'cinematic' ? '#skip-button' : '#continue-button')?.focus({ preventScroll: true })
    }, duration)
  })
  load()
}
