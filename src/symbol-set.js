import { cardPicture, defaultSymbolSet, symbolSets } from './card-art.js'
import { challenges, taskCards } from './chapter-data.js'

export const SYMBOL_SET_KEY = 'squidly-guide-me-home-symbol-set-v1'
const availableStorage = () => { try { return globalThis.localStorage } catch { return null } }

// How many of the cards the game shows a library has a picture for.
export const symbolSetCoverage = setId => {
  const needed = new Map()
  for (const task of challenges) for (const id of taskCards(task)) needed.set(`${task.chapterIndex}:${id}`, [id, task.chapterIndex])
  const ids = new Set([...needed.values()].map(([id]) => id))
  const covered = new Set([...needed.values()].filter(([id, chapterIndex]) => cardPicture(setId, id, chapterIndex)).map(([id]) => id))
  return { covered: covered.size, total: ids.size }
}
const usable = id => symbolSets.some(set => set.id === id) && symbolSetCoverage(id).covered > 0

export const readSymbolSet = (storage = availableStorage()) => {
  try {
    const saved = storage?.getItem(SYMBOL_SET_KEY)
    return usable(saved) ? saved : defaultSymbolSet
  } catch { return defaultSymbolSet }
}

// The library the board draws from. Changing it only swaps pictures; the
// message, choices and progress stay as they are.
export const createSymbolSetChoice = (storage = availableStorage()) => {
  let current = readSymbolSet(storage)
  const listeners = new Set()
  return {
    get value() { return current },
    set(id) {
      if (!usable(id) || id === current) return current
      current = id
      try { storage?.setItem(SYMBOL_SET_KEY, id) } catch { /* Keep the choice for this session. */ }
      listeners.forEach(listener => listener(current))
      return current
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) },
  }
}
