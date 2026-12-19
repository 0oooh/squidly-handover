import { chapters, challenges } from './chapter-data.js'
import { presentedChallenge } from './game.js'

export const journeySize = { width: 1536, height: 1024 }
// Extended paper art is registered to the same four landmarks. The vector
// terrain continues beyond these bounds too; both views share this camera guard.
export const journeyArtBounds = { left: -1960, top: -1670, width: 5530, height: 4200 }

// Shared anchors for vector landmarks, checkpoints and the camera.
export const journeyStops = [
  { x: 22, y: 64, summary: 'Find shelter, bring a light and clear the cave entrance.' },
  { x: 49, y: 44, summary: 'Ask the crab for help and find a sound that opens the gate.' },
  { x: 76, y: 64, summary: 'Wake the giant shell and discover a compass to guide Squidly.' },
  { x: 18, y: 10, summary: 'Understand Crab’s problem and plan how to cross together.' },
  { x: 87, y: 29, summary: 'Remember the adventure and tell the journey your way.' },
]

// The trail is decorative wayfinding. The camera must not follow its vertical bends.
const anchors = [{ x: 9, y: 73 }, ...journeyStops]
export const journeySegments = anchors.slice(0, -1).map((point, i) => {
  const before = anchors[Math.max(0, i - 1)], next = anchors[i + 1]
  const after = anchors[Math.min(anchors.length - 1, i + 2)]
  return [point,
    { x: point.x + (next.x - before.x) / 6, y: point.y + (next.y - before.y) / 6 },
    { x: next.x - (after.x - point.x) / 6, y: next.y - (after.y - point.y) / 6 }, next]
})
export const journeyRoutes = journeySegments.map(([a, b, c, d]) =>
  `M${a.x * 10} ${a.y * 10} C${b.x * 10} ${b.y * 10} ${c.x * 10} ${c.y * 10} ${d.x * 10} ${d.y * 10}`)
export const journeyPoint = position => {
  const bounded = Math.max(0, Math.min(journeyStops.length - 1, position))
  const index = Math.min(journeyStops.length - 2, Math.floor(bounded))
  const t = bounded - index, u = 1 - t
  const [a, b, c, d] = journeySegments[index + 1]
  return { x: u ** 3 * a.x + 3 * u ** 2 * t * b.x + 3 * u * t ** 2 * c.x + t ** 3 * d.x,
    y: u ** 3 * a.y + 3 * u ** 2 * t * b.y + 3 * u * t ** 2 * c.y + t ** 3 * d.y }
}

export const journeySnapshot = (challengeIndex, completedMessages, closingCutscene = '') => {
  const challenge = presentedChallenge(challengeIndex, closingCutscene)
  const current = challenge.chapterIndex
  let firstMessage = 0
  const stops = chapters.map((chapter, index) => {
    const chapterStart = firstMessage
    const count = Math.max(0, Math.min(chapter.challenges.length, completedMessages - firstMessage))
    firstMessage += chapter.challenges.length
    return {
      ...journeyStops[index], title: chapter.title, number: chapter.number, practiceFocus: chapter.practiceFocus,
      status: count === chapter.challenges.length ? 'complete' : index === current ? 'current' : 'ahead',
      current: index === current, completed: count, total: chapter.challenges.length,
      detail: index === current && count < chapter.challenges.length ? challenge.prompt : journeyStops[index].summary,
      milestones: chapter.challenges.map((task, step) => ({
        id: task.id,
        title: task.milestone ?? task.prompt,
        practice: task.practice ?? task.hint,
        prompt: task.prompt,
        challengeIndex: chapterStart + step,
        status: step < count ? 'complete' : step === count && index === current ? 'current' : 'ahead',
      })),
    }
  })
  return {
    current, stops,
    finished: completedMessages === challenges.length,
    travelledRoutes: current === 0 && completedMessages === 0 ? 0 : current + 1,
  }
}
