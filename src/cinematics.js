export const chapterTransitions = {
  chapter5: {
    chapter: 'Chapter 5', title: 'Home Again',
    shots: [
      { scene: 'home-departure', caption: 'Together, they left the gate behind.', animation: 'proud', duration: 3200, cues: [{ at: 400, sound: 'swim' }] },
      { scene: 'home-distance', caption: 'A familiar light shone through the water.', animation: 'curious', duration: 3200, cues: [] },
      { scene: 'home-doorway', caption: 'The same warm doorway.', animation: 'happy', duration: 3200, cues: [] },
      { scene: 'home-arrival', caption: 'Squidly was home.', animation: 'celebrate', duration: 3600, cues: [{ at: 900, sound: 'success' }] },
      { scene: 'home-title', caption: '', animation: 'happy', duration: 3200, title: true, cues: [] },
    ],
  },
  chapter4: {
    chapter: 'Chapter 4', title: 'The Way Across',
    shots: [
      { scene: 'tide-departure', caption: 'The compass needle held steady.', animation: 'curious', duration: 3200, cues: [{ at: 400, sound: 'light' }] },
      { scene: 'tide-passage', caption: 'Squidly followed it beyond the garden.', animation: 'proud', duration: 3200, cues: [{ at: 400, sound: 'swim' }] },
      { scene: 'tide-wide', caption: 'One last gate stood between Squidly and home.', animation: 'thinking', duration: 3600, cues: [] },
      { scene: 'tide-detail', caption: 'Crab was waiting, with nowhere to go.', animation: 'thinking', duration: 3200, cues: [] },
      { scene: 'tide-reveal', caption: '', animation: 'curious', duration: 3200, title: true, cues: [] },
    ],
  },
  chapter1: {
    chapter: 'Chapter 1', title: 'Into the Cave',
    shots: [
      { scene: 'opening-home', caption: 'It was a quiet day on Squidly’s reef.', animation: 'happy', duration: 3800,
        cues: [] },
      { scene: 'opening-current', caption: 'Then the water pulled the wrong way.', animation: 'surprised', duration: 3800,
        cues: [{ at: 900, sound: 'swim' }, { at: 2300, sound: 'swim' }] },
      { scene: 'opening-descent', caption: 'Home disappeared above.', animation: 'surprised', duration: 3200,
        cues: [{ at: 600, sound: 'swim' }] },
      { scene: 'opening-alone', caption: 'When the current stopped, nothing looked familiar.', animation: 'thinking', duration: 3800,
        cues: [] },
      { scene: 'opening-cave', caption: 'A cave. Somewhere to shelter from the current.', animation: 'thinking', duration: 4600,
        cues: [{ at: 1200, sound: 'cave-echo' }] },
    ],
  },
  chapter2: {
    chapter: 'Chapter 2', title: 'The Echoing Chamber',
    shots: [
      { scene: 'transition-dive', caption: 'Squidly followed the light into the passage.', animation: 'curious', duration: 3200,
        cues: [{ at: 450, sound: 'swim' }] },
      { scene: 'transition-tunnel', caption: 'Somewhere ahead, a shell was singing.', animation: 'listening', duration: 3600,
        cues: [{ at: 850, sound: 'cave-echo' }] },
      { scene: 'transition-glimmer', caption: 'The glow led around one last bend.', animation: 'curious', duration: 3200,
        cues: [{ at: 500, sound: 'swim' }] },
      { scene: 'transition-crab', caption: 'Someone was waiting on the other side.', animation: 'listening', duration: 3200,
        cues: [{ at: 850, sound: 'card-remove' }] },
      { scene: 'transition-reveal', caption: '', animation: 'curious', duration: 3400, title: true,
        cues: [{ at: 500, sound: 'light' }] },
    ],
  },
  chapter3: {
    chapter: 'Chapter 3', title: 'The Compass Shell',
    shots: [
      { scene: 'garden-gate', caption: 'With a wave to Crab, Squidly slipped through the gate.', animation: 'proud', duration: 3500,
        cues: [{ at: 350, sound: 'rock' }, { at: 1400, sound: 'swim' }] },
      { scene: 'garden-passage', caption: 'The song led on, towards a softer light.', animation: 'listening', duration: 3500,
        cues: [{ at: 750, sound: 'cave-echo' }] },
      { scene: 'garden-canopy', caption: 'Beyond the rocks, the water opened out.', animation: 'curious', duration: 3200,
        cues: [{ at: 400, sound: 'swim' }] },
      { scene: 'garden-discovery', caption: 'A quiet clearing waited below.', animation: 'thinking', duration: 3200,
        cues: [{ at: 900, sound: 'light' }] },
      { scene: 'garden-reveal', caption: '', animation: 'surprised', duration: 3600, title: true,
        cues: [{ at: 650, sound: 'light' }] },
    ],
  },
}

// All visual and sound beats share one cancellable sequence. There are no
// detached cue timers left behind when the player skips or restarts.
export const shotDisplayDuration = shot => shot.caption
  ? Math.max(shot.duration, 3400 + shot.caption.trim().split(/\s+/).length * 360)
  : shot.duration

export const playShots = async (shots, { isCurrent, show, sound, wait, offset = 0 }) => {
  for (const shot of shots) {
    if (!isCurrent()) return false
    const duration = shotDisplayDuration(shot)
    if (offset >= duration) { offset -= duration; continue }
    show(shot)
    let elapsed = offset
    offset = 0
    for (const cue of shot.cues) {
      if (cue.at < elapsed) continue
      await wait(cue.at - elapsed)
      if (!isCurrent()) return false
      sound(cue.sound)
      elapsed = cue.at
    }
    await wait(duration - elapsed)
  }
  return isCurrent()
}
