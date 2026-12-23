// Local, streamed CC0 recordings. Source links and processing notes are in
// public/audio/CREDITS.md; no external request is needed during play.
export const musicTracks = {
  game: { file: 'underwater.ogg', fallback: 'underwater.m4a', trim: .8 },
  arcade: { file: 'arcade-puzzle.mp3', trim: .65 },
  cinematic: { file: 'cinematic.mp3', trim: .72 },
}

// The flashlight search stays in the underwater scene.
export const musicForChallenge = challenge =>
  ['pipes', 'pairs', 'maze'].includes(challenge?.game) ? 'arcade' : 'game'
