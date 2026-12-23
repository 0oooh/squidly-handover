import { cards, cardTypes } from './chapter-data.js'
import { answerFor } from './game.js'

// What each word means, in a few plain words that never include the word itself.
const clues = {
  ask: 'Say it as a question', get: 'Take it with you', go: 'Swim to another place', move: 'Push it over there',
  open: 'What you do to a door', put: 'Set it down', touch: 'Feel it with your hand', use: 'Make it work for you', want: 'You would like it',
  no: 'The opposite of yes', closed: 'Shut tight', sad: 'You feel like crying', happy: 'You feel like smiling',
  into: 'From outside to inside', away: 'Far from here', on: 'At the top, not under', first: 'Before all the others', then: 'What comes next',
  because: 'Tells us why', for: 'A small joining word', and: 'Adds one more thing', is: 'Tells how things are now',
  cave: 'A dark, safe place', home: 'Where you live', gate: 'A big door in our way',
  crab: 'Our friend with claws', squidly: 'Our purple hero', help: 'What good friends give', current: 'Strong, moving water',
  light: 'It shines in the dark', rock: 'A big, heavy stone', anchor: 'It keeps a ship still', shell: 'You can hear the sea in it', compass: 'It points the way',
}

// Reveals what the missing word means and the colour of its category, never the word
// or its symbol. Choice and order stay editable.
export const slotHint = (challenge, index, message = []) => {
  const id = answerFor(challenge, message)[index]
  return { clue: clues[id], colour: cardTypes[cards[id].type].colour }
}

export const attachMessageHint = ({ button, getChallenge, getMessage, canEdit, render }) => {
  let challengeId = null, enabled = false
  const sync = () => {
    const challenge = getChallenge()
    if (challenge.id !== challengeId) { challengeId = challenge.id; enabled = false }
    button.setAttribute('aria-pressed', String(enabled))
    button.disabled = !canEdit()
  }
  button.addEventListener('click', () => {
    if (!canEdit()) return
    enabled = !enabled
    sync()
    render()
  })
  return {
    sync,
    reset() { challengeId = null; enabled = false; sync() },
    apply(slot, index, filled) {
      if (!enabled || filled) return
      const { clue, colour } = slotHint(getChallenge(), index, getMessage())
      slot.classList.add('has-hint')
      slot.style.setProperty('--hint-colour', colour)
      slot.setAttribute('aria-label', `Message slot ${index + 1}. Hint: ${clue}.`)
      slot.querySelector('.empty-label').textContent = clue
    },
  }
}
