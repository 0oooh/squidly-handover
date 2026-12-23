import { challenges } from './chapter-data.js'
import { messageText } from './message-text.js'

export const clearMessage = state =>
  state.message.some(Boolean) ? { ...state, message: state.message.map(() => null) } : state

export const attachMessageTools = ({ read, clear, preview, caption, getState, canEdit, onEdit, speech }) => {
  let reading = false, spoken = ''
  const text = () => messageText(getState().message, challenges[getState().challengeIndex])
  const sync = () => {
    const empty = !getState().message.some(Boolean)
    if (preview) preview.textContent = text() || 'Build your message.'
    clear.disabled = !canEdit() || empty
    read.disabled = !canEdit() || empty || !speech.supported
    const label = read.querySelector?.('[data-tool-label]') ?? read
    label.textContent = reading ? 'Stop' : 'Speak'
    read.setAttribute('data-reading', String(reading))
    read.setAttribute('aria-label', reading ? 'Stop reading message' : 'Read message aloud')
  }
  read.addEventListener('click', () => {
    if (read.disabled || !canEdit()) return
    if (reading) { speech.cancel(); return }
    spoken = text()
    speech.speak(spoken, read, { sentence: true, onStart: caption?.start, onBoundary: caption?.mark })
  })
  clear.addEventListener('click', () => {
    if (clear.disabled || !canEdit()) return
    const state = getState(), next = clearMessage(state)
    if (next === state) return
    speech.cancel()
    onEdit(next)
    sync()
  })
  speech.subscribe(element => {
    reading = element === read
    if (reading) caption?.show(spoken)
    else caption?.hide()
    sync()
  })
  return { sync }
}
