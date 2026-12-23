import { retryRound, sessionRandom } from './session-sync.js'
import { games } from './arcade-games.js'

// A mini-game takes the whole scene, with no window around it: the task's
// instructions stay where a message task shows them, and the game is drawn in
// the world (the cave search) or over it (the others). Each is one short
// round that can be lost and tried again; a game may let a lost round be
// skipped instead.

const icons = {
  again: '<svg class="tool-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5"/></svg>',
  skip: '<svg class="tool-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 8 7-8 7V5Zm14 0v14"/></svg>',
}

// A clock that stands still while the map, the menu or the checklist is open,
// so a timed game never runs on unseen. onPause(paused) is told when it stops
// and starts.
const createClock = (win, isPaused, onPause) => {
  const timers = new Set(), watchers = new Set()
  let last = win.performance.now(), frame = 0, paused = false, stopped = false
  const tick = now => {
    const elapsed = Math.min(100, now - last)
    last = now
    if (paused !== isPaused()) onPause(paused = !paused)
    if (!paused) {
      for (const timer of [...timers]) {
        timer.left -= elapsed
        if (timer.left <= 0 && timers.delete(timer)) timer.run()
      }
      for (const watch of [...watchers]) watch(elapsed / 1000)
    }
    if (!stopped) frame = win.requestAnimationFrame(tick)
  }
  frame = win.requestAnimationFrame(tick)
  return {
    // Both return a function that calls it off.
    after: (ms, run) => { const timer = { left: ms, run }; timers.add(timer); return () => timers.delete(timer) },
    // Calls run(seconds since the last frame) on every frame.
    every: run => { watchers.add(run); return () => watchers.delete(run) },
    stop: () => { stopped = true; timers.clear(); watchers.clear(); win.cancelAnimationFrame(frame) },
  }
}

// Answers a press at once: on pointer down, or on a click made from the
// keyboard or by assistive technology (a pointer's own click is ignored).
const onPress = (element, run) => {
  element.addEventListener('pointerdown', event => { if (event.button === 0) run(event) })
  element.addEventListener('click', event => { if (event.detail === 0) run(event) })
}

const open = ({ game, stage, layer, challenge, clock, isPaused, audio, reducedMotion, focus, done, ...tools }) => {
  const doc = game.ownerDocument, spec = games[challenge.game]
  const host = spec.inWorld ? stage : layer
  host.hidden = false
  host.innerHTML = spec.inWorld ? '<p class="minigame-live" aria-live="assertive"></p>' : `
    <div class="minigame-backdrop"></div>
    <div class="minigame-board">
      <div class="minigame-meter">
        <ol class="minigame-lights" role="img" hidden></ol>
        <div class="minigame-time" aria-hidden="true" hidden><i></i></div>
      </div>
      <div class="minigame-field"></div>
      <div class="minigame-ask" hidden><p></p><div><button type="button"></button><button class="minigame-skip" type="button" hidden>${icons.skip}<span>Skip</span></button></div></div>
    </div>
    <p class="minigame-live" aria-live="assertive"></p>`
  const find = selector => host.querySelector(selector)
  const field = find('.minigame-field'), lights = find('.minigame-lights'), time = find('.minigame-time'), askBox = find('.minigame-ask')
  const [askButton, skipButton] = askBox?.querySelectorAll('button') ?? []
  // bank is whatever a game keeps from one try to the next.
  const shared = tools.getSharedRound?.()
  const bank = {}
  const update = shared && (change => {
    shared.data = { ...shared.data, ...change }
    shared.publish()
  })
  let state = 'playing', fails = shared?.data.try ?? 0, round = null, pending = null, stopTime = null

  const enter = next => { state = host.dataset.state = next }
  const sfx = (name, rate) => audio.play(name, rate)
  const say = text => { find('.minigame-live').textContent = text }
  const shake = () => {
    if (reducedMotion) return
    host.classList.remove('is-shaking')
    void host.offsetWidth
    host.classList.add('is-shaking')
  }
  // Sparks fly out from a point of `within`, given in percent of its size.
  const burst = (within, x, y, count = 7) => {
    if (reducedMotion) return
    for (let index = 0; index < count; index++) {
      const spark = doc.createElement('i')
      spark.className = 'minigame-spark'
      spark.style.cssText = `left: ${x}%; top: ${y}%; --angle: ${360 / count * index + Math.random() * 30}deg; --far: ${26 + Math.random() * 34}px`
      spark.addEventListener('animationend', () => spark.remove())
      within.append(spark)
    }
  }
  const meter = {
    // Small lights that go out one by one; the round is lost with the last.
    lights(left, of) {
      const lost = lights.querySelectorAll('.is-lit').length > left
      lights.hidden = false
      lights.setAttribute('aria-label', `${left} of ${of} lights left`)
      lights.innerHTML = Array.from({ length: of }, (_, index) => `<li class="${index < left ? 'is-lit' : lost && index === left ? 'is-going' : ''}"></li>`).join('')
    },
    // The bar, full and waiting for the first move.
    ready() { time.hidden = false; time.style.setProperty('--left', 1) },
    // The bar runs out. The last seconds turn red and tick.
    time(seconds, onEnd, started) {
      meter.stop()
      let left = seconds
      const draw = () => {
        time.style.setProperty('--left', left / seconds)
        time.classList.toggle('is-low', left <= Math.min(10, seconds / 3))
      }
      time.hidden = false
      draw()
      stopTime = clock.every(elapsed => {
        const before = Math.ceil(left)
        left = Math.max(0, started ? seconds - Math.max(0, Date.now() - started) / 1000 : left - elapsed)
        if (left > 0 && left <= 5 && Math.ceil(left) < before) sfx('tick')
        draw()
        if (!left) { meter.stop(); onEnd() }
      })
    },
    stop() { stopTime?.(); stopTime = null },
    // The bar is put away, for a part of the round that is not timed.
    away() { meter.stop(); time.hidden = true },
  }
  // One round button in the middle of the board, under a line of words. With
  // `skip`, Skip stands beside it: the way on without playing the round again.
  const ask = (label, run, note = '', skip = false) => {
    enter('waiting')
    pending = run
    askBox.hidden = false
    askBox.firstElementChild.textContent = note
    askButton.innerHTML = `${icons.again}<span>${label}</span>`
    skipButton.hidden = !skip
    focus(askButton)
  }
  // The button's own run, or `run` in its place.
  const answer = run => {
    if (!pending) return
    run ??= pending
    pending = null
    askBox.hidden = true
    enter('playing')
    if (shared) {
      say('')
      time.classList.remove('is-low')
      if (run === clear) update({ left: 0, skipped: true })
      else {
        shared.data = retryRound(shared.data.seed, fails, bank, shared.role)
        shared.publish()
      }
    }
    run()
  }
  const build = () => {
    round?.stop()
    meter.stop()
    if (field) {
      field.replaceChildren()
      lights.hidden = time.hidden = true
      lights.replaceChildren()
    }
    enter('playing')
    // Focus left on a button outside the game (the map button, after a jump
    // from the map) is let go, so that the game's keys reach the game.
    if (!host.contains(doc.activeElement)) doc.activeElement?.blur()
    round = spec.round({
      game, stage, field, clock, meter, sfx, say, shake, burst, onPress, clear, fail, bank, focus, reducedMotion,
      shared, update, random: shared && sessionRandom(shared.data.seed),
      live: () => state === 'playing' && !isPaused(),
      // A round lost before is played a little gentler: 0, 1 or 2.
      ease: Math.min(fails, 2), challenge, ...tools,
    })
  }
  const clear = () => {
    if (state !== 'playing') return
    enter('cleared')
    meter.stop()
    round.stop()
    clock.after(reducedMotion || spec.inWorld ? 0 : 320, done)
  }
  const fail = (reason, { skip = false } = {}) => {
    if (state !== 'playing') return
    meter.stop()
    round.stop()
    fails += 1
    sfx('lose')
    shake()
    say(reason)
    ask('Try again', build, reason, skip)
  }

  askButton?.addEventListener('click', () => answer())
  skipButton?.addEventListener('click', () => answer(clear))
  const onKey = event => {
    if (shared && (event.defaultPrevented || event.key === ' ')) return
    if (isPaused() || event.metaKey || event.ctrlKey || event.altKey) return
    const press = event.key === ' ' || event.key === 'Enter'
    // A button outside the game (the map, the menu, read aloud) answers its own Space and Enter.
    const control = event.target.closest?.('button, a, input, select, textarea')
    if (press && control && !host.contains(control)) return
    if (state === 'waiting') {
      // Skip in focus answers its own Space and Enter; the left and right arrow keys move between the two buttons.
      if (press && control !== skipButton) { event.preventDefault(); answer() }
      else if (!skipButton.hidden && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) { event.preventDefault(); (event.key === 'ArrowLeft' ? askButton : skipButton).focus() }
      return
    }
    // A game's key never also presses the button in focus, even while it is held down.
    if (state === 'playing' && round.key?.(event.key, event.repeat)) event.preventDefault()
  }
  doc.addEventListener('keydown', onKey)

  sfx('swim')
  build()
  const sync = data => {
    if (state === 'cleared') return
    shared.data = data
    if (data.skipped) { enter('playing'); askBox.hidden = true; clear(); return }
    round.sync?.(data)
  }
  if (shared) sync(shared.data)
  return { sync, close() { doc.removeEventListener('keydown', onKey); round?.stop() } }
}

// One mini-game at a time: the cave search in `stage`, inside the world, and
// the others in `layer`, over it. While one runs, #game carries data-game.
export const attachMinigames = ({ game, stage, layer, isPaused = () => false, ...tools }) => {
  const win = game.ownerDocument.defaultView
  let current = null
  const stop = () => {
    if (!current) return
    current.clock.stop()
    current.session.close()
    current = null
    delete game.dataset.game
    for (const host of [stage, layer]) {
      host.hidden = true
      host.classList.remove('is-paused', 'is-shaking')
      delete host.dataset.state
      host.replaceChildren()
    }
  }
  return {
    stop,
    sync(data) {
      const previous = tools.getSharedRound().data
      // A conflicting flip or an already expired timer requires a clean replay.
      if (previous.flips?.some((card, i) => card !== data.flips?.[i]) ||
        (previous.rideAt && previous.rideAt !== data.rideAt) ||
        (layer.dataset.state === 'waiting' && !data.skipped)) return false
      current?.session.sync(data)
      return true
    },
    start(challenge, done) {
      stop()
      // Opening a private map must not stop the other player's clock.
      const paused = tools.getSharedRound?.() ? () => false : isPaused
      const clock = createClock(win, paused, value => {
        for (const host of [stage, layer]) host.classList.toggle('is-paused', value)
      })
      game.dataset.game = challenge.game
      current = { clock }
      current.session = open({ game, stage, layer, challenge, clock, isPaused, ...tools, done: () => { if (current?.clock === clock) done() } })
    },
  }
}
