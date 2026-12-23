import { cards, challenges, cutscenes, taskCards } from './chapter-data.js'
import { discoveries } from './object-discovery.js'
import { messageText } from './message-text.js'
import { pokeLines } from './character-reactions.js'
import { spokenWord } from './speech.js'
import { clipKey } from './voice-clips.js'

// Everything the game reads aloud, written exactly as it is spoken, with who
// says it. The recorded-voice generator works from this list, so keep any new
// spoken text reachable from here.
const defaultOrder = 'I recognise those cards! Let’s try a different order.'

export const voiceLines = () => {
  const lines = new Map()
  const add = (text, speaker) => {
    const spoken = String(text ?? '').trim()
    // Lines that differ only in case or spacing share one recording.
    if (spokenWord(spoken) && !lines.has(clipKey(spoken))) lines.set(clipKey(spoken), { text: spoken, speaker })
  }
  for (const beats of Object.values(cutscenes)) {
    for (const beat of beats) add(beat.text, beat.speaker === 'Squidly' ? 'squidly' : beat.speaker === 'Narrator' ? 'narrator' : 'crab')
  }
  for (const task of challenges) {
    // "Read instructions" reads the prompt and its hint as one passage.
    add(`${task.prompt} ${task.hint}`, 'narrator')
    if (task.ride) add(`${task.ride.prompt} ${task.ride.hint}`, 'narrator')
    add(task.successLine, 'squidly')
    if (task.game) continue
    const retry = task.retry
    add(retry?.order ?? defaultOrder, 'squidly')
    if (!retry) add(`Let’s try another message. ${task.hint}`, 'squidly')
    for (const line of [retry?.hint, retry?.cue, ...Object.values(retry?.cards ?? {})]) add(line, 'squidly')
    // Speak reads the built message; the right answer is the one worth recording. A story
    // is told a sentence at a time, so every memory is recorded in every place.
    if (task.steps) task.steps.forEach((_, at) => task.cardIds.forEach(id => add(messageText(task.steps.map((_, index) => index === at ? id : null), task), 'narrator')))
    else add(messageText(task.target), 'narrator')
  }
  for (const line of pokeLines) add(line, 'squidly')
  for (const item of discoveries) add(item.line, 'squidly')
  const sentences = [...lines.values()]
  // Single words: any word a player can tap, and every card name.
  const words = new Map()
  const addWord = word => { const spoken = spokenWord(word); if (spoken) words.set(spoken.toLowerCase(), spoken.toLowerCase()) }
  for (const { text } of sentences) for (const word of text.split(/\s+/u)) addWord(word)
  for (const task of challenges) for (const id of taskCards(task)) addWord(cards[id].label.toLowerCase())
  return [...sentences, ...[...words.values()].filter(word => !lines.has(word)).map(text => ({ text, speaker: 'narrator' }))]
}
