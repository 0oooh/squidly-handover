import { musicTracks } from './music.js'

export const soundFiles = {
  next: 'next.mp3',
  'card-place': 'card-place.mp3', 'card-remove': 'card-remove.mp3',
  success: 'success.mp3', retry: 'retry.mp3', light: 'light.mp3',
  swim: 'swim.mp3', rock: 'rock.mp3', poke: 'poke.mp3',
  'cave-echo': 'cave-echo.mp3',
  'bubble-pop': 'bubble-pop.mp3',
  'gate-rumble': 'gate-rumble.mp3',
  // Mini-game cues (scripts/make-sfx.mjs).
  flip: 'flip.mp3', step: 'step.mp3', bump: 'bump.mp3', ding: 'ding.mp3',
  tick: 'tick.mp3', go: 'go.mp3', found: 'found.mp3', fanfare: 'fanfare.mp3', lose: 'lose.mp3',
}
const storageKey = 'squidly-audio-v1'
const defaults = { music: 0.2, effects: 0.5 }
export const musicFadeSeconds = 2.4
// Volumes go in steps of 10%, the steps of the menu's minus and plus buttons.
export const audioSettings = saved => Object.fromEntries(Object.keys(defaults).map(key => [key,
  Number.isFinite(saved?.[key]) ? Math.max(0, Math.min(10, Math.round(saved[key] * 10))) / 10 : defaults[key]]))

export const createGameAudio = (win = window) => {
  const doc = win.document
  let saved
  try { saved = JSON.parse(win.localStorage.getItem(storageKey)) } catch { /* Private storage may be unavailable. */ }
  let settings = audioSettings(saved)
  let context, effectsGain, musicGain
  const tracks = new Map()
  let musicMode = 'game', fadeTimer = 0
  let started = false
  let ducked = false
  let generation = 0
  let error = ''
  let playback = 'idle', musicRequest = 0, requestedMode = ''
  const buffers = new Map()
  const sources = new Set()
  const listeners = new Set()
  const emit = () => listeners.forEach(listener => listener({ ...settings }, error, playback))
  const setPlayback = value => { if (playback !== value) { playback = value; emit() } }
  const report = () => { error = 'Some audio could not load. Refresh to try again.'; emit() }
  const ramp = (gain, value) => {
    if (!gain) return
    gain.gain.setTargetAtTime(value, context.currentTime, 0.12)
  }
  const updateVolume = () => {
    // User volume / speech ducking must never replace a track's crossfade.
    if (musicGain) musicGain.gain.setTargetAtTime(settings.music * (ducked ? .18 : 1), context.currentTime, ducked ? .12 : .65)
    ramp(effectsGain, settings.effects * (ducked ? 0.35 : 1))
  }
  const stopEffects = () => {
    generation++
    for (const source of sources) { source.stop(); source.disconnect() }
    sources.clear()
  }
  const load = name => {
    if (!buffers.has(name)) buffers.set(name,
      win.fetch(`./public/audio/${soundFiles[name]}`)
        .then(response => { if (!response.ok) throw new Error('Audio unavailable'); return response.arrayBuffer() })
        .then(data => context.decodeAudioData(data))
        .catch(() => { report(); return null }))
    return buffers.get(name)
  }
  const getTrack = mode => {
    if (!tracks.has(mode)) {
      const gain = context.createGain()
      gain.gain.value = 0
      gain.connect(musicGain)
      // The session's Audio constructor already creates a media source.
      const media = doc.createElement('audio')
      media.crossOrigin = 'anonymous'
      media.preload = 'none'
      media.loop = true
      const { file, fallback } = musicTracks[mode]
      const useFallback = fallback && !media.canPlayType('audio/ogg; codecs="vorbis"')
      media.src = `./public/audio/${useFallback ? fallback : file}`
      context.createMediaElementSource(media).connect(gain)
      media.addEventListener('error', report)
      tracks.set(mode, { media, gain, ready: false, envelope: { from: 0, to: 0, at: 0, duration: 0 } })
    }
    return tracks.get(mode)
  }
  const levelAt = track => {
    const e = track.envelope
    const progress = e.duration ? Math.max(0, Math.min(1, (context.currentTime - e.at) / e.duration)) : 1
    return e.from + (e.to - e.from) * progress
  }
  const fadeTo = (track, to, duration) => {
    const from = levelAt(track), now = context.currentTime
    track.gain.gain.cancelScheduledValues(now)
    track.gain.gain.setValueAtTime(from, now)
    track.gain.gain.linearRampToValueAtTime(to, now + duration)
    track.envelope = { from, to, at: now, duration }
  }
  const pauseMusic = () => {
    musicRequest++; requestedMode = ''
    win.clearTimeout(fadeTimer)
    tracks.forEach(track => {
      track.media.pause()
      track.ready = false
      fadeTo(track, 0, 0)
    })
  }
  const dissolve = mode => {
    win.clearTimeout(fadeTimer)
    for (const [key, track] of tracks) fadeTo(track, key === mode ? musicTracks[key].trim : 0, musicFadeSeconds)
    fadeTimer = win.setTimeout(() => {
      if (mode !== musicMode) return
      for (const [key, track] of tracks) if (key !== mode) track.media.pause()
    }, musicFadeSeconds * 1000 + 100)
  }
  const playMusic = () => {
    if (!started || !settings.music || doc.hidden) return
    const mode = musicMode, track = getTrack(mode)
    if (requestedMode === mode || (!track.media.paused && track.envelope.to > 0)) return
    const request = ++musicRequest
    requestedMode = mode
    // Keep the outgoing track playing until the incoming media can actually play.
    track.media.play().then(() => {
      if (request !== musicRequest) {
        if (mode !== musicMode && requestedMode !== mode) track.media.pause()
        return
      }
      requestedMode = ''
      if (doc.hidden || !settings.music) { track.media.pause(); return }
      track.ready = true
      dissolve(mode)
      setPlayback(context.state === 'running' ? 'playing' : 'blocked')
    }).catch(reason => {
      if (request !== musicRequest) return
      requestedMode = ''
      if (reason.name === 'NotAllowedError') setPlayback('blocked')
      else if (reason.name !== 'AbortError') report()
    })
  }
  const unlock = () => {
    if (doc.hidden) return
    try {
      if (!context) {
        context = new (win.AudioContext || win.webkitAudioContext)()
        effectsGain = context.createGain()
        effectsGain.connect(context.destination)
        musicGain = context.createGain()
        musicGain.gain.value = 0
        musicGain.connect(context.destination)
        context.addEventListener?.('statechange', () => {
          if (doc.hidden || !settings.music) return
          const track = tracks.get(musicMode)
          setPlayback(context.state !== 'running' ? 'blocked' : track?.ready && !track.media.paused ? 'playing' : 'loading')
        })
        // Only tiny effects are decoded in memory. The long music track is streamed.
        Object.keys(soundFiles).forEach(load)
      }
      started = true
      if (context.state === 'suspended') {
        setPlayback('blocked')
        context.resume().then(() => {
          if (!doc.hidden && settings.music && context.state === 'running') {
            playMusic()
            const track = tracks.get(musicMode)
            if (track?.ready && !track.media.paused) setPlayback('playing')
          }
        }).catch(reason => { if (reason.name === 'NotAllowedError') setPlayback('blocked'); else report() })
      }
      updateVolume()
      playMusic()
    } catch { report() }
  }
  // rate above 1 plays the effect faster and higher: a run of right answers climbs.
  const play = async (name, rate = 1) => {
    if (!soundFiles[name] || !settings.effects || doc.hidden) return
    unlock()
    if (!context) return
    const run = generation
    const requestedAt = win.performance.now()
    const buffer = await load(name)
    // Never play an old effect after a reset, mute, or slow first download.
    if (!buffer || run !== generation || doc.hidden || !settings.effects || win.performance.now() - requestedAt > 600) return
    if (sources.size >= 4) { const oldest = sources.values().next().value; oldest.stop(); oldest.disconnect(); sources.delete(oldest) }
    const source = context.createBufferSource()
    source.buffer = buffer
    if (rate !== 1) source.playbackRate.value = rate
    source.connect(effectsGain)
    sources.add(source)
    source.onended = () => { sources.delete(source); source.disconnect() }
    source.start()
  }
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) {
      stopEffects()
      pauseMusic()
      context?.suspend().catch(report)
    } else if (started) unlock()
  })
  win.addEventListener('pagehide', () => { stopEffects(); pauseMusic() })
  win.addEventListener('pageshow', () => { if (started && !doc.hidden) unlock() })
  const setMusic = mode => {
    if (!Object.hasOwn(musicTracks, mode) || mode === musicMode) return
    musicMode = mode
    stopEffects()
    win.clearTimeout(fadeTimer)
    if (!started) return
    if (mode === 'cinematic') getTrack(mode).media.currentTime = 0
    playMusic()
    updateVolume()
    // Reversing before the incoming play() settles must restore the active mix.
    if (tracks.get(mode)?.envelope.to > 0 && requestedMode !== mode) {
      musicRequest++; requestedMode = ''; dissolve(mode)
    }
  }
  return {
    get settings() { return { ...settings } },
    get playback() { return playback },
    tryAutoplay() { if (settings.music) unlock() },
    unlock, play, setMusic,
    subscribe(listener) { listeners.add(listener); listener({ ...settings }, error, playback); return () => listeners.delete(listener) },
    set(key, value) {
      if (!(key in defaults)) return
      settings = audioSettings({ ...settings, [key]: value })
      try { win.localStorage.setItem(storageKey, JSON.stringify(settings)) } catch { /* Keep session settings. */ }
      if (!settings.effects) stopEffects()
      if (!settings.music) { pauseMusic(); setPlayback('muted') }
      else if (started) playMusic()
      updateVolume()
      emit()
    },
    duck(value) { ducked = value; updateVolume() },
    reset(mode = 'game') { stopEffects(); setMusic(mode); for (const track of tracks.values()) track.media.currentTime = 0 },
  }
}
