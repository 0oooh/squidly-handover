// Recorded voice lines (made by scripts/generate-voice.mjs). When a line has a
// recording the game plays it; anything else is read by the browser's voice.
export const clipKey = text => String(text).trim().replace(/\s+/gu, ' ').toLowerCase()
export const findClip = (manifest, text) => manifest?.clips?.[clipKey(text)] ?? null

// The recordings that together read a text: its own, or one for each of its sentences.
export const findClips = (manifest, text) => {
  const whole = findClip(manifest, text)
  if (whole) return [whole]
  const parts = [...text.matchAll(/\S[^.!?]*[.!?]+/gu)].map(sentence => ({ ...findClip(manifest, sentence[0]), at: sentence.index }))
  return parts.length > 1 && parts.every(part => part.src) ? parts : null
}

export const loadVoiceClips = async (fetch = globalThis.fetch, url = './public/voice/manifest.json') => {
  try {
    const response = await fetch(url, { cache: 'no-cache' })
    if (!response.ok) return null
    const manifest = await response.json()
    return Object.keys(manifest?.clips ?? {}).length ? manifest : null
  } catch { return null }
}

// Play clips one after another, reporting the start and each word as the recording
// reaches it, the same way the browser voice reports word boundaries. They share one
// player: Safari lets a player that a press has started go on, but may block a new one.
export const playClips = (win, clips, { onStart, onBoundary, onEnd, onFail }) => {
  const player = new win.Audio(clips[0].src)
  let frame = 0, clip = 0, next = 0, stopped = false
  const follow = () => {
    if (stopped) return
    const { words = [], at = 0 } = clips[clip], now = player.currentTime * 1000
    while (next < words.length && words[next][1] <= now) onBoundary?.(at + words[next++][0])
    frame = win.requestAnimationFrame(follow)
  }
  const stop = () => { stopped = true; win.cancelAnimationFrame(frame); player.pause() }
  const fail = () => { if (!stopped) { stop(); onFail?.() } }
  const play = () => player.play()?.catch?.(fail)
  player.addEventListener('playing', () => { if (!stopped && next === 0) { onStart?.(); follow() } }, { once: true })
  player.addEventListener('ended', () => {
    if (stopped) return
    if (clip === clips.length - 1) { stop(); onEnd?.(); return }
    clip += 1; next = 0
    player.src = clips[clip].src
    play()
  })
  player.addEventListener('error', fail)
  play()
  return { stop }
}
