import { cards, challenges } from './chapter-data.js'

// A queued puzzle can belong to the next chapter while the previous chapter's
// closing dialogue is still on screen. HUD and map must describe the visible chapter.
export const presentedChallenge = (challengeIndex, closingCutscene = '') => {
  const challenge = challenges[challengeIndex], previous = challenges[challengeIndex - 1]
  return previous?.nextCutscene === closingCutscene && previous.chapterIndex !== challenge.chapterIndex ? previous : challenge
}

// A mini-game has no cards to choose from and no message to build.
export const createChapterState = (challengeIndex = 0) => ({
  challengeIndex,
  cardIds: [...(challenges[challengeIndex].cardIds ?? [])],
  message: Array(challenges[challengeIndex].target?.length ?? 0).fill(null),
  attempts: 0,
})

export const addCard = (state, cardId) => {
  if (!cards[cardId] || !state.cardIds.includes(cardId)) return state
  if (state.message.includes(cardId) || messageIsFull(state)) return state
  const emptyIndex = state.message.findIndex(value => !value)
  return placeCard(state, cardId, emptyIndex)
}

export const placeCard = (state, cardId, messageIndex) => {
  const challenge = challenges[state.challengeIndex]
  if (!cards[cardId] || !state.cardIds.includes(cardId)) return state
  if (messageIndex < 0 || messageIndex >= challenge.target.length) return state

  const message = [...state.message]
  const previousIndex = message.indexOf(cardId)
  const displacedCard = message[messageIndex]
  if (previousIndex >= 0) message[previousIndex] = null
  message[messageIndex] = cardId
  if (previousIndex >= 0 && displacedCard && displacedCard !== cardId) message[previousIndex] = displacedCard
  return { ...state, message }
}

export const removeCard = (state, messageIndex) => {
  if (messageIndex < 0 || messageIndex >= state.message.length) return state
  const message = [...state.message]
  message[messageIndex] = null
  return { ...state, message }
}

export const messageIsFull = state => {
  const target = challenges[state.challengeIndex].target
  return Boolean(target) && state.message.length === target.length && state.message.every(Boolean)
}

// The answer to check a message against. A task can accept other orders of it too:
// then it is the one that fits the words chosen so far best.
export const answerFor = ({ target, otherOrders = [] }, message) => {
  const misses = order => order.filter((id, index) => message[index] && message[index] !== id).length
  return otherOrders.reduce((best, order) => misses(order) < misses(best) ? order : best, target)
}

export const checkMessage = state => {
  const { message } = state
  const wrongIndices = (answerFor(challenges[state.challengeIndex], message) ?? [])
    .map((cardId, index) => cardId === message[index] ? -1 : index)
    .filter(index => index >= 0)
  return {
    correct: messageIsFull(state) && wrongIndices.length === 0,
    wrongIndices,
    state: wrongIndices.length ? { ...state, attempts: state.attempts + 1 } : state,
  }
}

export const advanceChallenge = state => {
  if (state.challengeIndex >= challenges.length - 1) return null
  return createChapterState(state.challengeIndex + 1)
}
