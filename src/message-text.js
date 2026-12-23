import { cards } from './chapter-data.js'

const objects = new Set(['light', 'rock', 'anchor', 'shell', 'crab', 'pearl', 'key', 'compass', 'gate'])
const noun = id => objects.has(id) ? `the ${cards[id].label.toLowerCase()}` : null
const places = { cave: 'the cave', 'open-water': 'open water', home: 'home', gate: 'the gate' }
const verbs = { get: 'gets', move: 'moves', touch: 'touches', open: 'opens', use: 'uses', want: 'wants' }

// Format the chosen message, never the target answer. Incomplete or unsupported
// combinations remain literal so grammar assistance cannot silently solve a task.
export const messageText = (message, { steps, tells } = {}) => {
  // A story told step by step: one sentence for every memory chosen so far, in the order chosen.
  if (steps) return message.map((id, index) => id && `${steps[index]}, ${tells[id]}.`).filter(Boolean).join(' ')
  const literal = message.filter(Boolean).map(id => cards[id].label.toLowerCase()).join(' ')
  if (!message.length || !message.every(Boolean)) return literal
  if (message.every(id => cards[id].story)) {
    return message.map(id => `Squidly ${cards[id].label.toLowerCase()}.`).join(' ')
  }
  if (literal === 'squidly is home and happy') return 'Squidly is home and happy.'
  const [action, object, relation, destination] = message
  const story = {
    'squidly home': 'Squidly lived on the home reef.',
    'current away': 'A current swept Squidly away.',
    'squidly sad': 'Squidly felt sad.',
  }
  if (story[literal]) return story[literal]
  if (literal === 'crab sad because gate closed') return 'Crab is sad because the gate is closed.'
  if (literal === 'help crab') return 'Squidly helps Crab.'
  if (literal === 'crab happy') return 'Crab is happy.'
  if (literal === 'first open gate then go') return 'First, Squidly opens the gate. Then Squidly goes through.'
  if (message.length === 2) {
    if (action === 'go' && places[object]) return `Squidly goes ${object === 'home' ? '' : 'to '}${places[object]}.`
    if (verbs[action] && noun(object)) return `Squidly ${verbs[action]} ${noun(object)}.`
    if (['yes', 'no'].includes(action) && noun(object)) return `Squidly ${action === 'no' ? 'does not want' : 'wants'} ${noun(object)}.`
  }
  if (message.length === 3) {
    if (action === 'go' && ['into', 'under'].includes(object) && (places[relation] || noun(relation))) {
      return `Squidly goes ${object} ${places[relation] || noun(relation)}.`
    }
    if (action === 'move' && noun(object) && relation === 'away') return `Squidly moves ${noun(object)} away.`
  }
  if (message.length === 4) {
    if (action === 'ask' && object === 'crab' && relation === 'for' && destination === 'help') return 'Squidly asks the crab for help.'
    if (action === 'put' && noun(object) && ['on', 'under', 'into'].includes(relation) && (places[destination] || noun(destination))) {
      return `Squidly puts ${noun(object)} ${relation} ${places[destination] || noun(destination)}.`
    }
  }
  return literal
}
