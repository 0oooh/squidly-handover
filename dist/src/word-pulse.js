// Bounce each word as the voice reaches it, wherever text is read aloud. The
// engine's word positions lead when it reports them; otherwise an estimated
// reading pace keeps the words moving. Visual only.
export const wordAt = (words, charIndex) => words.findLastIndex(word => word.start <= charIndex)

// Reading pace at the game's speech rate, for engines that never report word boundaries.
export const estimatedWordMs = word =>
  Math.round((110 + 55 * word.replace(/[^\p{L}\p{N}]/gu, '').length) / .88) + (/[.,!?]$/.test(word) ? 260 : 0)

const boing = [
  { transform: 'translateY(0) scale(1)', easing: 'cubic-bezier(.2, .7, .3, 1)' },
  { transform: 'translateY(-.42em) scale(.97, 1.06)', offset: .3, easing: 'cubic-bezier(.6, 0, .8, .4)' },
  { transform: 'translateY(0) scale(1.07, .93)', offset: .58, easing: 'ease-out' },
  { transform: 'translateY(-.1em) scale(1)', offset: .78, easing: 'ease-in' },
  { transform: 'translateY(0) scale(1)' },
]
export const bounceWord = (element, reducedMotion = false) => { if (!reducedMotion) element.animate?.(boing, { duration: 560 }) }

// `words` are [{ text, start, element }], `start` being the word's position in the spoken text.
export const createWordPulse = ({ win = globalThis, reducedMotion = false } = {}) => {
  let words = [], current = -1, timer = 0
  const say = index => {
    if (index === current || !words[index]) return
    words[current]?.element.classList.remove('is-current')
    current = index
    words[index].element.classList.add('is-current')
    bounceWord(words[index].element, reducedMotion)
  }
  const estimate = index => {
    if (index >= words.length) return
    say(index)
    timer = win.setTimeout(() => estimate(index + 1), estimatedWordMs(words[index].text))
  }
  return {
    follow(list) {
      this.stop()
      words = list
      // Some engines never announce that they began either.
      timer = win.setTimeout(() => estimate(0), 700)
    },
    // The voice began: keep an estimated pace until real word positions arrive.
    start() {
      win.clearTimeout(timer)
      estimate(0)
    },
    // Word positions only move forward: if the estimate ran ahead of a late
    // first report, wait for the voice to catch up instead of jumping back.
    mark(charIndex) {
      win.clearTimeout(timer)
      const index = wordAt(words, charIndex)
      if (index > current) say(index)
    },
    stop() {
      win.clearTimeout(timer)
      words[current]?.element.classList.remove('is-current')
      current = -1
    },
  }
}
