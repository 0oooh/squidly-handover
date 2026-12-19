// One timeline owns approach, contact, effort and release. Restart invalidates
// it at every beat, so a stale action cannot roll the next game's rock away.
export const playRockAction = async ({ isCurrent, scene, pose, sound, wait }) => {
  const beats = [
    ['rock-approach', 'curious', 'swim', 1550],
    ['rock-brace', 'thinking', null, 650],
    ['rock-push', 'proud', 'rock', 1600],
    ['rock-release', 'happy', null, 800],
    ['clear', 'proud', null, 900],
  ]
  for (const [name, expression, effect, duration] of beats) {
    if (!isCurrent()) return false
    scene(name)
    pose(expression)
    if (effect) sound(effect)
    await wait(duration)
  }
  return isCurrent()
}
