import { createWordPulse } from './word-pulse.js'

// While Speak reads the built message, show that sentence where the task
// prompt sits and bounce each word as it is said; of several sentences, the one
// being said. The prompt returns when the reading ends. Visual only: speech, game state and the prompt stay as they are.
export const captionWords = text => [...text.matchAll(/\S+/g)].map(match => ({ text: match[0], start: match.index }))

export const attachMessageCaption = ({ copy, caption, reducedMotion = false }) => {
  const doc = copy.ownerDocument
  const pulse = createWordPulse({ win: doc.defaultView, reducedMotion })
  return {
    show(text) {
      const words = captionWords(text).map(word => ({ ...word, element: Object.assign(doc.createElement('span'), { textContent: word.text }) }))
      const sentences = []
      words.forEach((word, index) => {
        if (!index || /[.!?]$/.test(words[index - 1].text)) sentences.push(doc.createElement('div'))
        sentences.at(-1).append(word.element)
      })
      caption.replaceChildren(...sentences)
      copy.classList.add('is-captioning')
      pulse.follow(words)
    },
    start: () => pulse.start(),
    mark: charIndex => pulse.mark(charIndex),
    hide() {
      pulse.stop()
      copy.classList.remove('is-captioning')
    },
  }
}
