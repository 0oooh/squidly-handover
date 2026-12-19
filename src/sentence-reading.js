import { spokenWord } from './speech.js'
import { createWordPulse } from './word-pulse.js'

// Each word button with where its word starts in the joined, spoken text. The
// buttons were made from the same text, one per word that has letters or digits.
export const spokenWords = containers => {
  let offset = 0
  return containers.flatMap(container => {
    const text = container.dataset.readText ?? container.textContent
    const buttons = [...(container.querySelectorAll?.('.read-word') ?? [])]
    const words = [...text.matchAll(/\S+/g)].filter(([word]) => spokenWord(word))
      .map((match, index) => ({ text: match[0], start: offset + match.index, element: buttons[index] }))
    offset += text.length + 1
    return words.filter(word => word.element)
  })
}

export const attachSentenceReading = (bindings, speech, audio, pulse = createWordPulse({
  reducedMotion: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
})) => {
  let speakingElement = null
  const sync = () => {
    for (const { button, label } of bindings) {
      button.disabled = !speech.supported || !audio.settings.speech
      const action = speakingElement === button ? 'Stop reading' : label
      button.setAttribute('aria-label', action)
      button.title = !speech.supported ? 'Speech is unavailable in this browser' :
        !audio.settings.speech ? 'Turn on Read words aloud in the game menu' : action
    }
  }
  for (const { button, containers } of bindings) {
    button.addEventListener('click', () => {
      if (button.disabled) return
      if (speakingElement === button) { speech.cancel(); return }
      // Read the original sentences, not the split word-button accessible names.
      const text = containers.map(container => container.dataset.readText ?? container.textContent).join(' ')
      pulse.follow(spokenWords(containers))
      speech.speak(text, button, { sentence: true, onStart: pulse.start, onBoundary: pulse.mark })
    })
  }
  speech.subscribe(element => {
    if (!bindings.some(binding => binding.button === element)) pulse.stop()
    speakingElement = element
    sync()
  })
  audio.subscribe(sync)
}
