import { cards, cardTypes } from './chapter-data.js'

// Reveals a category, never a symbol or a target word. Choice and order stay editable.
export const slotHint = (challenge, index) => cardTypes[cards[challenge.target[index]].type]

export const attachMessageHint = ({ button, getChallenge, canEdit, render }) => {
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
      const category = slotHint(getChallenge(), index)
      slot.classList.add('has-category-hint')
      slot.style.setProperty('--hint-colour', category.colour)
      slot.setAttribute('aria-label', `Message slot ${index + 1}. Hint: ${category.label}.`)
      // Colour is supplemented by a small category label, not an answer,
      // unless the slot's role already says the same word.
      slot.querySelector('.empty-label').textContent = category.label === slot.dataset.role ? '' : category.label
    },
  }
}
