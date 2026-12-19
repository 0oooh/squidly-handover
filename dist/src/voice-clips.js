// Recorded voice lines (made by scripts/generate-voice.mjs). When a line has a
// recording the game plays it; anything else is read by the browser's voice.
export const clipKey = text => String(text).trim().replace(/\s+/gu, ' ').toLowerCase()
export const findClip = (manifest, text) => manifest?.clips?.[clipKey(text)] ?? null

export const loadVoiceClips = async (fetch = globalThis.fetch, url = './public/voice/manifest.json') => {
  try {
    const response = await fetch(url, { cache: 'no-cache' })
    if (!response.ok) return null
    const manifest = await response.json()
    return Object.keys(manifest?.clips ?? {}).length ? manifest : null
  } catch { return null }
}

// Play one clip, reporting its start and each word as the recording reaches it,
// the same way the browser voice reports word boundaries.
export const playClip = (win, clip, { onStart, onBoundary, onEnd, onFail }) => {
  const player = new win.Audio(clip.src)
  let frame = 0, next = 0, stopped = false
  const words = clip.words ?? []
  const follow = () => {
    if (stopped) return
    const now = player.currentTime * 1000
    while (next < words.length && words[next][1] <= now) onBoundary?.(words[next++][0])
    frame = win.requestAnimationFrame(follow)
  }
  const stop = () => { stopped = true; win.cancelAnimationFrame(frame); player.pause() }
  player.addEventListener('playing', () => { if (!stopped && next === 0) { onStart?.(); follow() } }, { once: true })
  player.addEventListener('ended', () => { if (!stopped) { stop(); onEnd?.() } })
  player.addEventListener('error', () => { if (!stopped) { stop(); onFail?.() } })
  const started = player.play()
  started?.catch?.(() => { if (!stopped) { stop(); onFail?.() } })
  return { stop }
}
