import { findClip, playClip } from './voice-clips.js'

export const spokenWord = text => text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
// A higher-quality voice the system has installed (macOS names them "Premium"
// or "Enhanced") is chosen before the compact one of the preferred accent.
export const englishVoice = voices => voices.filter(voice => /^en(?:[-_]|$)/i.test(voice.lang))
  .sort((a, b) => {
    const score = voice => (voice.localService ? 10 : 0) + (/premium|enhanced/i.test(voice.name) ? 5 : 0) + (/^en[-_]AU$/i.test(voice.lang) ? 3 : /^en[-_]GB$/i.test(voice.lang) ? 2 : 0) + (voice.default ? 1 : 0)
    return score(b) - score(a)
  })[0]

export const createWordSpeech = (audio, win = window) => {
  const synth = win.speechSynthesis
  const supported = Boolean(synth && win.SpeechSynthesisUtterance)
  let active = null
  let activeElement = null
  let watchdog = 0
  // Recorded lines (see voice-clips.js), and the one playing now.
  let clips = null, recording = null
  const listeners = new Set()
  const emit = () => listeners.forEach(listener => listener(activeElement))
  const clear = () => {
    win.clearTimeout(watchdog)
    recording?.stop()
    recording = null
    activeElement?.classList.remove('is-speaking')
    activeElement = null
    active = null
    audio.duck(false)
    emit()
  }
  const cancel = () => { clear(); if (supported) synth.cancel() }
  audio.subscribe(settings => { if (!settings.speech) cancel() })
  win.document.addEventListener('visibilitychange', () => { if (win.document.hidden) cancel() })
  win.addEventListener('pagehide', cancel)

  const begin = (token, element, timeout) => {
    active = token
    activeElement = element
    element?.classList.add('is-speaking')
    audio.duck(true)
    emit()
    // Some engines omit completion events; never leave the music ducked indefinitely.
    watchdog = win.setTimeout(() => { if (active === token) cancel() }, timeout)
  }

  const speakAloud = (spokenText, element, { onStart, onBoundary }) => {
    // Safari reports a cancelled reading's end against whatever is queued
    // straight after it, closing the new one at once. If something is still
    // talking, start only once the engine confirms it stopped.
    const stopping = synth.speaking ? active : null
    cancel()
    const utterance = new win.SpeechSynthesisUtterance(spokenText)
    utterance.voice = englishVoice(synth.getVoices()) ?? null
    utterance.lang = utterance.voice?.lang ?? 'en-AU'
    utterance.rate = 0.88
    utterance.volume = 1
    // Retain until completion, including on Safari.
    begin(utterance, element, Math.max(8000, spokenText.split(/\s+/u).length * 900 + 4000))
    const finish = () => { if (active === utterance) clear() }
    utterance.onend = finish
    utterance.onerror = finish
    // Optional reading progress for captions. Not every engine reports word boundaries.
    utterance.onstart = () => { if (active === utterance) onStart?.() }
    utterance.onboundary = event => { if (active === utterance && event.name !== 'sentence') onBoundary?.(event.charIndex) }
    const start = () => { if (active === utterance) try { synth.speak(utterance) } catch { finish() } }
    if (!stopping) { start(); return }
    let fallback = 0, waiting = true
    const stopped = () => {
      if (!waiting) return
      waiting = false
      win.clearTimeout(fallback)
      stopping.onend = stopping.onerror = null
      start()
    }
    stopping.onend = stopping.onerror = stopped
    fallback = win.setTimeout(stopped, 250)
  }

  // A recorded line plays in place of the browser voice and reports the same events.
  const playRecording = (clip, spokenText, element, hooks) => {
    cancel()
    const token = {}
    begin(token, element, Math.max(8000, (clip.duration ?? 0) + 4000))
    recording = playClip(win, clip, {
      onStart: () => { if (active === token) hooks.onStart?.() },
      onBoundary: index => { if (active === token) hooks.onBoundary?.(index) },
      onEnd: () => { if (active === token) clear() },
      // A missing or blocked file falls back to the browser voice.
      onFail: () => { if (active !== token) return; recording = null; clear(); speakAloud(spokenText, element, hooks) },
    })
  }

  return {
    supported, cancel,
    useClips(manifest) { clips = manifest },
    subscribe(listener) { listeners.add(listener); listener(activeElement); return () => listeners.delete(listener) },
    speak(text, element = null, { sentence = false, onStart, onBoundary } = {}) {
      if (!supported || !audio.settings.speech || win.document.hidden) return
      const spokenText = sentence ? text.trim() : spokenWord(text)
      if (!spokenWord(spokenText)) return
      const clip = win.Audio ? findClip(clips, spokenText) : null
      if (clip) playRecording(clip, spokenText, element, { onStart, onBoundary })
      else speakAloud(spokenText, element, { onStart, onBoundary })
    },
  }
}
