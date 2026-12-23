// What each place in a message is for, in plain words: the empty slots read
// "Action, Where, Thing" instead of "1, 2, 3". A role names the word's job
// in this message, so HELP is an Action in "help crab" but a Thing in
// "ask crab for help".
const roles = {
  Action: ['go', 'get', 'move', 'touch', 'open', 'use', 'ask', 'put', 'want', 'look', 'stop', 'wait'],
  Who: ['crab', 'squidly'],
  Thing: ['cave', 'home', 'gate', 'open-water', 'light', 'rock', 'anchor', 'shell', 'compass', 'current', 'pearl', 'key', 'help'],
  Where: ['into', 'away', 'on', 'under'],
  When: ['first', 'then'],
  Feeling: ['sad', 'happy'],
  Answer: ['yes', 'no'],
  Describe: ['closed'],
  Glue: ['and', 'because', 'is', 'for'],
}
const roleOf = Object.fromEntries(Object.entries(roles).flatMap(([role, ids]) => ids.map(id => [id, role])))

export const roleNames = Object.keys(roles)

export const slotRole = ({ target, steps }, index) => {
  // Where the task is to put memories in order, the places are the steps of the story.
  if (steps) return steps[index]
  const id = target[index]
  // A message that starts with HELP tells Squidly what to do.
  if (id === 'help' && index === 0) return 'Action'
  return roleOf[id] ?? 'Word'
}
