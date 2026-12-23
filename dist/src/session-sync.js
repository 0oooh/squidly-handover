import { challenges, cutscenes } from './chapter-data.js'
import { chapterTransitions } from './cinematics.js'
import { lockRound, mazeRound, pairsRound, rideRound, routeTurns } from './minigame-logic.js'

// Each write replaces a whole snapshot. Keep the board and the round in the
// same value so a late listener never has to join two out-of-order updates.
export const connectSession = (api, receive, clock = globalThis) => {
  const id = crypto.randomUUID()
  const pending = new Map(), latest = new Map(), displayed = new Map()
  let next = 0, timer = null, number = 0, applying = false
  const flush = () => {
    timer = null
    if (!pending.size) return
    const delay = next - clock.Date.now()
    if (delay > 0) { timer = clock.setTimeout(flush, delay); return }
    const [path, value] = pending.entries().next().value
    pending.delete(path)
    next = clock.Date.now() + (value.round?.route ? 105 : 55)
    api.firebaseSet(path, JSON.stringify(value))
    if (pending.size && timer === null) flush()
  }
  const send = (path, data) => {
    if (applying) return
    const value = { ...data, v: 1, by: id, n: ++number, time: clock.Date.now() }
    // A quick first edit must still take both players out of the map.
    if (path === 'state' && !value.act && pending.get(path)?.act === 'map') value.act = 'map'
    pending.set(path, value)
    latest.set(path, number)
    displayed.set(path, id + ':' + number)
    if (timer === null) flush()
  }
  for (const [path, accept] of Object.entries(receive)) {
    let first = true
    const seen = new Map()
    api.firebaseOnValue(path, raw => {
      const initial = first
      first = false
      if (initial && path === 'sound' && raw === null) { receive.sound(null); return }
      if (typeof raw !== 'string' || raw.length > 5120) return
      let value
      try { value = JSON.parse(raw) } catch { return }
      if (value?.v !== 1 || typeof value.by !== 'string' || !Number.isSafeInteger(value.n) || !Number.isFinite(value.time)) return
      const { by, n } = value
      if (n <= (seen.get(by) ?? 0)) return
      seen.set(by, n)
      if (path === 'say' && (initial || by === id)) return
      if (by === id && n !== latest.get(path)) return
      // A buffered drag belongs to the old board. Don't send it after a
      // partner starts another activity or retries the round.
      const queued = pending.get(path)
      if (path === 'state' && queued && by !== id && validState(value) &&
        (value.act === 'map' || (queued.task === value.task && queued.round?.try < value.round?.try))) {
        pending.delete(path)
      }
      const key = by + ':' + n
      if (displayed.get(path) === key) return
      displayed.set(path, key)
      applying = true
      try { accept(value, initial) } finally { applying = false }
    })
  }
  return send
}

export const validState = ({ at, task, done, message, attempts, scene, line, act, round }) => {
  if (!Number.isInteger(task)) return false
  const challenge = challenges[task]
  if (!challenge || !Number.isInteger(done) || done < 0 || done > challenges.length ||
    !Number.isSafeInteger(attempts) || attempts < 0 || !Array.isArray(message) ||
    message.length !== (challenge.target?.length ?? 0)) return false
  const ids = message.filter(id => id !== null)
  if (ids.some(id => !challenge.cardIds.includes(id)) || new Set(ids).size !== ids.length) return false
  if (act && act !== 'map' && (act !== 'do' || at !== 'play' || ids.length !== message.length)) return false
  if (at === 'cinematic') return scene === `chapter${challenge.chapterIndex + 1}` && Object.hasOwn(chapterTransitions, scene)
  if (at === 'cutscene') return typeof scene === 'string' && Object.hasOwn(cutscenes, scene) &&
    Number.isInteger(line) && !!cutscenes[scene][line]
  if (at === 'complete') return task === challenges.length - 1
  if (at === 'play') return !challenge.game
  if (at !== 'game' || !challenge.game || !Number.isInteger(round?.seed) ||
    round.seed < 0 || round.seed > 0xffffffff || !Number.isSafeInteger(round.try) || round.try < 0) return false
  const indices = (list, limit, max) => Array.isArray(list) && list.length <= max &&
    list.every(i => Number.isInteger(i) && i >= 0 && i < limit)
  const { turns, flips, started, route, rideAt, left, marks, driver } = round
  const timed = Number.isFinite(started) && started > 0
  if (round.skipped && !(challenge.game === 'maze' && rideAt && left === 0)) return false
  if (challenge.game === 'pipes') {
    const count = lockRound.size[0] * lockRound.size[1]
    return turns === undefined || (timed && indices(turns, 100000, count) && turns.length === count)
  }
  if (challenge.game === 'pairs') return flips === undefined || indices(flips, pairsRound.pairs * 2, 24)
  if (challenge.game !== 'maze') return true
  if (route === undefined) return rideAt === undefined
  const cells = mazeRound.size[0] * mazeRound.size[1]
  if (!indices(route, cells, cells) || !route.length || new Set(route).size !== route.length) return false
  if (rideAt === undefined) return timed
  const count = routeTurns(route).length
  return Number.isFinite(rideAt) && rideAt > 0 && ['host', 'participant'].includes(driver) &&
    count >= mazeRound.turns[0] && count <= mazeRound.turns[1] && indices(marks, 3, count) &&
    Number.isInteger(left) && left >= 0 && left <= rideRound.slips
}

// The maze stays in the local round bank through a timeout and a ride retry.
// Rejoining players must regenerate those same walls from the saved seed.
export const retryRound = (seed, attempt, { maze, route }, role) => ({
  seed: maze ? seed : (seed + 1) >>> 0,
  try: attempt,
  ...(route && { route, rideAt: Date.now() + 600, driver: role, marks: [], left: rideRound.slips }),
})

export const sessionRandom = seed => () => {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 4294967296
}

export const shareSound = (audio, speech, doc, context, send) => {
  let last = audio.settings
  audio.subscribe(settings => {
    const changed = settings.music !== last.music || settings.effects !== last.effects
    last = settings
    if (changed) send('sound', settings)
  })
  const ids = ['read-instructions', 'read-dialogue', 'speak-message']
  const reading = button => button.getAttribute('aria-label')?.startsWith('Stop reading')
  const words = () => [...doc.querySelectorAll('.read-word')].filter(word => !word.closest('[hidden]'))
  doc.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (!button || button.disabled) return
    const word = button.matches('.read-word') ? words().indexOf(button) : -1
    if (word < 0 && !ids.includes(button.id)) return
    send('say', { what: button.id, word, stop: !!reading(button), context: context() })
  }, true)
  return {
    sound(value) {
      if (!value) {
        queueMicrotask(() => { if (doc.defaultView.session_info?.user === 'host') send('sound', audio.settings) })
        return
      }
      for (const key of ['music', 'effects']) {
        if (Number.isFinite(value[key]) && audio.settings[key] !== value[key]) audio.set(key, value[key])
      }
    },
    say(value) {
      if (value.context !== context()) return
      const button = Number.isInteger(value.word) && value.word >= 0
        ? words()[value.word] : ids.includes(value.what) && doc.getElementById(value.what)
      if (!button || button.disabled || !button.getClientRects().length) return
      if (value.stop || reading(button)) speech.cancel()
      if (!value.stop) button.click()
    },
  }
}
