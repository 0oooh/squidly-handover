import { createMascot } from '../mascot/runtime.js'
import { createDefaultDefinition } from '../mascot/model.js'
import { appearanceForSkin } from './character-skin.js'
import { addCard, advanceChallenge, checkMessage, createChapterState, messageIsFull, placeCard, removeCard, presentedChallenge } from './game.js'
import { cards, cardTypes, challenges, chapters, cutscenes } from './chapter-data.js'
import { symbolMarkup } from './symbols.js'
import { attachCursorFollow } from './cursor-follow.js'
import { addPokeAnimation, applyPokeMotion, pokeLines, retryLine } from './character-reactions.js'
import { createGameAudio } from './audio.js'
import { musicForChallenge } from './music.js'
import { createWordSpeech } from './speech.js'
import { loadVoiceClips } from './voice-clips.js'
import { attachWordReading } from './word-reading.js'
import { attachSentenceReading } from './sentence-reading.js'
import { createGameFocus, isFreePress } from './game-focus.js'
import { attachMessageTools } from './message-tools.js'
import { attachJellyDrag } from './jelly.js'
import { chapterTransitions, playShots, shotDisplayDuration } from './cinematics.js'
import { attachLiquidDialogue } from './liquid-dialogue.js'
import { attachSeaBubbles } from './sea-bubbles.js'
import { attachWaterRefraction } from './water-refraction.js'
import { cardPicture } from './card-art.js'
import { createSymbolSetChoice } from './symbol-set.js'
import { attachChapterGoals } from './chapter-goals.js'
import { attachCrabRig } from './crab-rig.js'
import { attachStartScreen, prepareOpening } from './start-screen.js'
import { createSceneMotion } from './scene-motion.js'
import { attachClickSwim } from './click-swim.js'
import { lightAnchor } from './light-anchor.js'
import { playRockAction } from './rock-action.js'
import { playPropAction, attachCarriedProps } from './prop-actions.js'
import { attachGateReveal } from './gate-reveal.js'
import { attachObjectDiscovery } from './object-discovery.js'
import { attachJourneyMap } from './journey-map.js'
import { journeyDevEnabled } from './journey-dev.js'
import { dialogueWidth, placeRelative, placementClearOf, relativeBox } from './dialogue-anchor.js'
import { attachMessageHint } from './message-hint.js'
import { createFollowThrough, rigPosition } from './follow-through.js'
import { attachMessageCaption } from './message-caption.js'
import { slotRole } from './slot-roles.js'
import { attachAccess } from './session-access.js'
import { connectSession, shareSound, validState } from './session-sync.js'
import { attachMinigames } from './minigames.js'

const elements = {
  game: document.querySelector('#game'),
  mascotHost: document.querySelector('#mascot-host'),
  chapterLabel: document.querySelector('#chapter-label'),
  progressBar: document.querySelector('#progress-bar'),
  progressLabel: document.querySelector('#progress-label'),
  dialogue: document.querySelector('#dialogue'),
  dialogueSpeaker: document.querySelector('#dialogue-speaker'),
  dialogueText: document.querySelector('#dialogue-text'),
  continueButton: document.querySelector('#continue-button'),
  skipButton: document.querySelector('#skip-button'),
  cinematic: document.querySelector('#cinematic'),
  cinematicCaption: document.querySelector('#cinematic-caption'),
  cinematicTitle: document.querySelector('#cinematic-title'),
  cinematicChapter: document.querySelector('#cinematic-chapter'),
  cinematicName: document.querySelector('#cinematic-name'),
  messageHud: document.querySelector('#message-hud'),
  challengeNumber: document.querySelector('#challenge-number'),
  challengePrompt: document.querySelector('#challenge-prompt'),
  challengeHint: document.querySelector('#challenge-hint'),
  messageSlots: document.querySelector('#message-slots'),
  doButton: document.querySelector('#do-button'),
  cellCount: document.querySelector('#cell-count'),
  grid: document.querySelector('#aac-grid'),
  status: document.querySelector('#game-status'),
  restart: document.querySelector('#restart-button'),
  complete: document.querySelector('#chapter-complete'),
  completeLabel: document.querySelector('#complete-label'),
  completeTitle: document.querySelector('#complete-title'),
  completeCopy: document.querySelector('#complete-copy'),
  replay: document.querySelector('#replay-button'),
}

const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const definition = createDefaultDefinition()
definition.appearance.renderMode = 'rigged-2d'
Object.assign(definition.appearance, appearanceForSkin('sketch'))
definition.appearance.stageColor = '#061b30'
addPokeAnimation(definition)

const mascot = createMascot('#mascot-host', {
  definition,
  animation: 'listening',
  autoplay: false,
  reducedMotion,
})

const audio = createGameAudio()
const gameFocus = createGameFocus(elements)
const speech = createWordSpeech(audio)
// Recorded lines, when scripts/generate-voice.mjs has made them; otherwise the browser voice.
const voiceReady = loadVoiceClips().then(manifest => { if (manifest) speech.useClips(manifest); return manifest })
const renderWords = attachWordReading([elements.challengePrompt, elements.challengeHint, elements.dialogueText], speech)
attachSentenceReading([
  { button: document.querySelector('#read-instructions'), containers: [elements.challengePrompt, elements.challengeHint], label: 'Read instructions aloud' },
  { button: document.querySelector('#read-dialogue'), containers: [elements.dialogueText], label: 'Read dialogue aloud' },
], speech)
const liquidDialogue = attachLiquidDialogue(elements.dialogue)
const seaBubbles = attachSeaBubbles(document.querySelector('#sea-bubbles'), audio)
attachWaterRefraction(elements.game)
attachCrabRig(document.querySelector('.crab-npc'), elements.mascotHost, elements.game)
attachGateReveal(elements.game)
const symbolSet = createSymbolSetChoice()
export { mascot, audio, symbolSet, voiceReady }
let gameStarted = false
let send, sharedRound
const publish = (act = '') => {
  if (!send) return
  const at = elements.game.dataset.phase
  send('state', {
    at, task: state.challengeIndex, done: completedMessages, message: state.message, attempts: state.attempts, act,
    scene: at === 'cinematic' ? cinematicDestination : cutsceneName, line: cutsceneIndex,
    round: at === 'game' ? sharedRound.data : undefined,
  })
}
// After Play, retain a recovery control if the browser still blocks sound.
const soundStart = document.querySelector('#sound-start')
audio.subscribe((settings, error, playback) => { soundStart.hidden = !gameStarted || !settings.music || playback !== 'blocked' })
soundStart.addEventListener('click', () => audio.unlock())
document.addEventListener('pointerdown', event => { if (gameStarted && event.isTrusted) audio.unlock() }, { passive: true })
document.addEventListener('keydown', event => { if (gameStarted && event.isTrusted && ['Enter', ' '].includes(event.key)) audio.unlock() })

let state = createChapterState()
let completedMessages = 0
let cutsceneName = 'opening'
let cutsceneIndex = 0
let busy = false
let dialogueAnchorFrame = 0
let lightAnchorFrame = 0
let cinematicRun = 0
let cinematicDestination = 'chapter2'
let draggedCardId = null
let touchDrag = null
let suppressCardClickUntil = 0
let reactionKind = ''
let feedbackLine = ''
let pokeTimer = 0
let pokeCount = 0
let pokeStartedAt = 0
let inspectedObject = null
const chapterGoals = attachChapterGoals(document.querySelector('#chapter-goals'), { getCompleted: () => completedMessages })
// The logo brings out the current chapter's checklist at any time.
chapterGoals.attachToggle(document.querySelector('#chapter-goals-toggle'), () => Math.max(0, Number(elements.game.dataset.chapter || 1) - 1))

attachObjectDiscovery(elements.game, {
  canInspect: () => !busy && !touchDrag && !draggedCardId && reactionKind !== 'poke',
  inspect: (item, button) => {
    reactionKind = 'inspect'
    inspectedObject = button
    mascot.play('curious')
    audio.play(item.sound)
    showDialogue('Squidly', item.line, 'Okay!', 'reaction')
    gameFocus.move(elements.continueButton)
  },
})

const messageTools = attachMessageTools({
  read: document.querySelector('#speak-message'),
  clear: document.querySelector('#clear-message'),
  caption: attachMessageCaption({ copy: document.querySelector('.challenge-copy'), caption: document.querySelector('#message-caption'), reducedMotion }),
  getState: () => state,
  canEdit: () => !busy && elements.game.dataset.phase === 'play',
  onEdit: next => {
    state = next
    renderChallenge()
    publish()
    audio.play('card-remove')
    gameFocus.move(elements.grid.querySelector('button:not(:disabled)'))
  },
  speech,
})

const jelly = attachJellyDrag(elements.game, elements.mascotHost, () =>
  !busy && reactionKind !== 'poke' && !touchDrag && !draggedCardId
  && ['play', 'cutscene'].includes(elements.game.dataset.phase)
  && !document.querySelector('#game-menu-panel:not([hidden])'))
mascot.set2DPointModifier(jelly.deform)
const followThrough = createFollowThrough()
attachCursorFollow(mascot, elements.game, elements.mascotHost, (pose, timestamp, reduce) => {
  const posed = reactionKind === 'poke' ? applyPokeMotion(pose, timestamp - pokeStartedAt, reduce) : pose
  return jelly.apply(reduce ? posed : followThrough.sample(posed, timestamp, rigPosition(elements.mascotHost.parentElement)), timestamp, reduce)
})

const wait = duration => new Promise(resolve => window.setTimeout(resolve, duration))

const illuminatedScenes = new Set(['lit', 'blocked', 'clear', 'rock-approach', 'rock-brace', 'rock-push', 'rock-release', 'entering', 'transition-dive', 'transition-tunnel', 'transition-rockfall'])
const unlitScenes = new Set(['opening', 'drifting', 'choice', 'approach', 'dark', 'opening-cave'])

const stopLightAnchor = () => {
  if (!lightAnchorFrame) return
  cancelAnimationFrame(lightAnchorFrame)
  lightAnchorFrame = 0
}

const followMascotWithLight = () => {
  stopLightAnchor()
  const updatePosition = () => {
    if (!illuminatedScenes.has(elements.game.dataset.scene)) {
      lightAnchorFrame = 0
      return
    }
    const rect = elements.mascotHost.getBoundingClientRect()
    const world = document.querySelector('.world')
    const point = lightAnchor(rect, world.getBoundingClientRect(), world.clientWidth, world.clientHeight)
    elements.game.style.setProperty('--light-x', `${point.x}px`)
    elements.game.style.setProperty('--light-y', `${point.y}px`)
    lightAnchorFrame = requestAnimationFrame(updatePosition)
  }
  updatePosition()
}

const moveToScene = createSceneMotion(elements.game, document.querySelector('#mascot'), reducedMotion)
attachCarriedProps(elements.game, elements.mascotHost)
attachClickSwim(elements.game, moveToScene, {
  reducedMotion,
  canSwim: () => !busy && !reactionKind && !touchDrag && !draggedCardId
    && !document.querySelector('#game-menu-panel:not([hidden])'),
})
const setScene = (scene, restart = false) => {
  if (!moveToScene(scene, restart)) return
  elements.game.dataset.lighting = unlitScenes.has(scene) ? 'unlit' : illuminatedScenes.has(scene) ? 'carried' : 'ambient'
  if (illuminatedScenes.has(scene)) followMascotWithLight()
  else stopLightAnchor()
}

const updateChapterHeader = challenge => {
  const chapter = chapters[challenge.chapterIndex]
  elements.game.dataset.chapter = chapter.number
  elements.chapterLabel.textContent = `Chapter ${chapter.number}`
  elements.progressLabel.textContent = `${challenge.chapterStep + 1} / ${challenge.chapterLength}`
  elements.progressBar.style.width = `${(challenge.chapterStep / challenge.chapterLength) * 100}%`
}

const stopDialogueAnchor = () => {
  if (!dialogueAnchorFrame) return
  cancelAnimationFrame(dialogueAnchorFrame)
  dialogueAnchorFrame = 0
}

const followMascotWithDialogue = () => {
  stopDialogueAnchor()
  // The host includes generous transparent rig padding. Anchor to the visible body,
  // measured once against a container that moves only when the speaker travels.
  const npc = elements.dialogue.dataset.kind === 'npc'
  const body = npc
    ? document.querySelector('.crab-npc')
    : [...elements.mascotHost.querySelectorAll('.mascot-skin')].at(-1) ?? elements.mascotHost
  const frame = npc ? body : elements.mascotHost.parentElement
  const fit = relativeBox(body.getBoundingClientRect(), frame.getBoundingClientRect())
  // Use the checklist's layout box, never its sliding transform.
  const goals = document.querySelector('#chapter-goals')
  const header = document.querySelector('.hud-header')

  const updatePosition = () => {
    if (elements.dialogue.hidden || elements.dialogue.dataset.kind === 'narrator') {
      dialogueAnchorFrame = 0
      return
    }

    const mascotRect = placeRelative(fit, frame.getBoundingClientRect())
    const gameRect = elements.game.getBoundingClientRect()
    const localBody = {
      left: mascotRect.left - gameRect.left, top: mascotRect.top - gameRect.top,
      width: mascotRect.width, height: mascotRect.height,
    }
    const designPixel = parseFloat(getComputedStyle(elements.game).getPropertyValue('--px')) || 1
    const preferred = (elements.dialogue.dataset.mode === 'reaction' ? 370 : 470) * designPixel
    elements.dialogue.style.maxWidth = `${dialogueWidth(localBody, gameRect, preferred)}px`
    const dialogueRect = elements.dialogue.getBoundingClientRect()
    const goalsBox = goals && !goals.hidden && !goals.classList.contains('is-leaving')
      ? { left: goals.offsetLeft, top: goals.offsetTop, right: goals.offsetLeft + goals.offsetWidth, bottom: goals.offsetTop + goals.offsetHeight }
      : null
    const { left, top, tail, tailY } = placementClearOf(localBody, dialogueRect, {
      width: gameRect.width, height: gameRect.height, topInset: header.getBoundingClientRect().bottom - gameRect.top + 12,
    }, goalsBox)
    if (elements.dialogue.dataset.tail !== tail) elements.dialogue.dataset.tail = tail
    if (tailY === undefined) delete elements.dialogue.dataset.tailY
    else if (elements.dialogue.dataset.tailY !== String(tailY)) elements.dialogue.dataset.tailY = tailY
    elements.dialogue.style.left = `${left}px`
    elements.dialogue.style.top = `${top}px`
    dialogueAnchorFrame = requestAnimationFrame(updatePosition)
  }

  updatePosition()
}

const renderDialogueText = text => renderWords(elements.dialogueText, text)

const showDialogue = (speaker, text, buttonLabel = 'Continue', mode = 'story') => {
  const kind = speaker === 'Narrator' ? 'narrator' : speaker === 'Squidly' ? 'squidly' : 'npc'
  stopDialogueAnchor()
  elements.dialogue.classList.remove('is-presenting')
  elements.dialogue.dataset.kind = kind
  elements.dialogue.dataset.mode = mode
  elements.dialogue.dataset.tail = ''
  elements.dialogue.style.removeProperty('left')
  elements.dialogue.style.removeProperty('top')
  elements.dialogue.style.removeProperty('max-width')
  elements.dialogueSpeaker.textContent = speaker
  renderDialogueText(text)
  elements.continueButton.setAttribute('aria-label', buttonLabel)
  elements.continueButton.hidden = false
  elements.dialogue.hidden = false
  elements.dialogue.classList.add('is-presenting')
  if (kind !== 'narrator') followMascotWithDialogue()
  liquidDialogue.present()
}

const hideDialogue = () => {
  stopDialogueAnchor()
  liquidDialogue.hide()
  speech.cancel()
  document.querySelector('#story-pictures').hidden = true
  elements.dialogue.classList.remove('is-presenting')
  elements.dialogue.hidden = true
}

const clearReactions = () => {
  clearTimeout(pokeTimer)
  pokeTimer = 0
  inspectedObject = null
  if (reactionKind) hideDialogue()
  reactionKind = ''
  delete elements.game.dataset.reaction
  feedbackLine = ''
}

const showRetry = () => {
  reactionKind = 'retry'
  mascot.play('thinking')
  showDialogue('Squidly', feedbackLine, 'Try again', 'reaction')
}

const finishPoke = () => {
  clearTimeout(pokeTimer)
  pokeTimer = 0
  if (reactionKind !== 'poke') return
  const dialogueHadFocus = elements.dialogue.contains(document.activeElement)
  reactionKind = ''
  delete elements.game.dataset.reaction
  if (elements.game.dataset.phase === 'cutscene') showCutsceneBeat()
  else if (feedbackLine) showRetry()
  else {
    hideDialogue()
    mascot.play(challenges[state.challengeIndex].chapterStep === 2 ? 'thinking' : 'listening')
    if (dialogueHadFocus) gameFocus.move(elements.mascotHost)
  }
}

const expirePoke = () => {
  if (reactionKind !== 'poke') return
  // Keep a manually requested reading intact, but allow Okay!/navigation to dismiss it.
  if (elements.dialogue.querySelector('.is-speaking')) {
    pokeTimer = window.setTimeout(expirePoke, 250)
    return
  }
  finishPoke()
}

const pokeSquidly = () => {
  if (busy || touchDrag || draggedCardId || !['play', 'cutscene'].includes(elements.game.dataset.phase)) return
  clearTimeout(pokeTimer)
  reactionKind = 'poke'
  pokeStartedAt = performance.now()
  elements.game.dataset.reaction = 'poke'
  mascot.play('game-poked')
  audio.play('poke')
  showDialogue('Squidly', pokeLines[pokeCount++ % pokeLines.length], 'Okay!', 'reaction')
  // Only the playful interruption expires. A retry hint and the same story beat are restored.
  pokeTimer = window.setTimeout(expirePoke, 3600)
}

const showCutsceneBeat = (restartScene = false) => {
  const beat = cutscenes[cutsceneName][cutsceneIndex]
  updateChapterHeader(presentedChallenge(state.challengeIndex, cutsceneName))
  elements.game.dataset.phase = 'cutscene'
  elements.messageHud.hidden = true
  elements.skipButton.hidden = false
  setScene(beat.scene, restartScene)
  mascot.play(beat.animation)
  const lastBeat = cutsceneIndex === cutscenes[cutsceneName].length - 1
  const retelling = cutsceneName === 'journey-retelling'
  showDialogue(beat.speaker, beat.text, lastBeat ? (retelling ? 'Finish' : 'Play') : 'Continue')
  const pictures = document.querySelector('#story-pictures')
  pictures.hidden = !retelling
  const currentPicture = [0, 1, 2, 3, 3, 4, -1][cutsceneIndex]
  pictures.querySelectorAll('li').forEach((picture, index) => {
    if (retelling && index === currentPicture) picture.setAttribute('aria-current', 'step')
    else picture.removeAttribute('aria-current')
  })
}

const finishCutscene = () => {
  clearReactions()
  elements.skipButton.hidden = true
  hideDialogue()
  if (cutsceneName === 'chapter2-ending') {
    playChapterThreeTransition()
    return
  }
  if (cutsceneName === 'chapter3-ending') {
    playChapterCinematic('chapter4')
    return
  }
  if (cutsceneName === 'chapter4-ending') {
    playChapterCinematic('chapter5')
    return
  }
  if (cutsceneName === 'journey-retelling') {
    showChapterComplete()
    return
  }
  startChallenge()
}

const advanceCutsceneBeat = () => {
  if (busy) return
  if (reactionKind === 'inspect') {
    reactionKind = ''
    if (feedbackLine) showRetry()
    else hideDialogue()
    mascot.play(feedbackLine ? 'thinking' : 'listening')
    gameFocus.move(feedbackLine ? elements.continueButton : inspectedObject)
    inspectedObject = null
    return
  }
  if (reactionKind === 'poke') { finishPoke(); return }
  if (reactionKind === 'retry') {
    clearReactions()
    mascot.play(challenges[state.challengeIndex].chapterStep === 2 ? 'thinking' : 'listening')
    gameFocus.move(elements.messageSlots.querySelector('.is-wrong button') ?? elements.grid.querySelector('button:not(:disabled)'))
    return
  }
  if (elements.game.dataset.phase !== 'cutscene') return
  audio.play('next')
  cutsceneIndex += 1
  if (cutsceneIndex >= cutscenes[cutsceneName].length) finishCutscene()
  else showCutsceneBeat()
  publish()
}

const startCutscene = (name, restartScene = false, line = 0) => {
  speech.cancel()
  jelly.cancel()
  clearReactions()
  minigames.stop()
  busy = false
  cutsceneName = name
  cutsceneIndex = line
  const opening = chapters.findIndex(chapter => chapter.openingCutscene === name)
  if (opening >= 0) {
    chapterGoals.show(opening)
    audio.setMusic('game')
  }
  showCutsceneBeat(restartScene)
  gameFocus.move(elements.continueButton)
}

const enterChapterOne = () => {
  cinematicRun += 1
  elements.cinematic.hidden = true
  elements.cinematicTitle.hidden = true
  elements.skipButton.hidden = true
  startChallenge()
}

const enterChapterTwo = () => {
  cinematicRun += 1
  busy = false
  elements.cinematic.hidden = true
  elements.cinematicTitle.hidden = true
  elements.skipButton.hidden = true
  setScene('chapter2-arrival')
  updateChapterHeader(challenges[state.challengeIndex])
  startCutscene('chapter2-opening')
}

const enterChapterThree = () => {
  cinematicRun += 1
  busy = false
  elements.cinematic.hidden = true
  elements.cinematicTitle.hidden = true
  elements.skipButton.hidden = true
  setScene('chapter3-arrival')
  updateChapterHeader(challenges[state.challengeIndex])
  startCutscene('chapter3-opening')
}

const enterLaterChapter = number => {
  cinematicRun += 1
  busy = false
  elements.cinematic.hidden = true
  elements.cinematicTitle.hidden = true
  elements.skipButton.hidden = true
  updateChapterHeader(challenges[state.challengeIndex])
  startCutscene(`chapter${number}-opening`)
}

const playChapterCinematic = async (destination, offset = 0) => {
  const run = ++cinematicRun
  const transition = chapterTransitions[destination]
  cinematicDestination = destination
  speech.cancel()
  jelly.cancel()
  clearReactions()
  minigames.stop()
  audio.setMusic('cinematic')
  busy = true
  hideDialogue()
  elements.messageHud.hidden = true
  elements.game.dataset.phase = 'cinematic'
  elements.skipButton.hidden = false
  elements.cinematic.hidden = false
  elements.cinematicTitle.hidden = true
  elements.cinematicChapter.textContent = transition.chapter
  elements.cinematicName.textContent = transition.title
  gameFocus.move(elements.skipButton)
  const finished = await playShots(transition.shots, {
    offset,
    isCurrent: () => run === cinematicRun,
    wait,
    sound: name => audio.play(name),
    show: shot => {
      // The chapter title card (or Chapter 1's last scene) brings in its checklist.
      if (shot.title || shot === transition.shots.at(-1)) chapterGoals.show(Number(destination.slice('chapter'.length)) - 1)
      elements.game.style.setProperty('--shot-duration', `${shotDisplayDuration(shot)}ms`)
      setScene(shot.scene)
      mascot.play(shot.animation)
      elements.cinematicCaption.textContent = shot.caption
      elements.cinematicTitle.hidden = !shot.title
      elements.cinematic.classList.remove('is-changing')
      void elements.cinematic.offsetWidth
      elements.cinematic.classList.add('is-changing')
    },
  })
  if (finished) {
    if (destination === 'chapter1') enterChapterOne()
    else if (destination === 'chapter4') enterLaterChapter(4)
    else if (destination === 'chapter5') enterLaterChapter(5)
    else if (destination === 'chapter3') enterChapterThree()
    else enterChapterTwo()
  }
}

const playChapterTransition = offset => playChapterCinematic('chapter2', offset)
const playChapterThreeTransition = () => playChapterCinematic('chapter3')

const skipCurrentCutscene = () => {
  if (elements.game.dataset.phase === 'cinematic') {
    if (cinematicDestination === 'chapter1') enterChapterOne()
    else if (cinematicDestination === 'chapter4') enterLaterChapter(4)
    else if (cinematicDestination === 'chapter5') enterLaterChapter(5)
    else if (cinematicDestination === 'chapter3') enterChapterThree()
    else enterChapterTwo()
  }
  else finishCutscene()
  publish()
}

const picture = card => cardPicture(symbolSet.value, card.id, challenges[state.challengeIndex].chapterIndex)
// A whole printed card replaces the drawn layout; a bare symbol keeps the word under it.
const cardArt = card => picture(card)?.style === 'card' ? picture(card).src : null
const symbolArt = card => picture(card)?.style === 'symbol'
  ? `<img class="aac-symbol-art" src="${picture(card).src}" alt="" draggable="false" />` : symbolMarkup(card.symbol)

const cardMarkup = card => card.story
  ? `<span class="story-card-picture" aria-hidden="true"><img class="story-card-scene" src="./public/${card.story.background}" style="object-position: ${card.story.position || 'center'}" alt="" draggable="false" /><span class="story-card-squid">${symbolMarkup('squidly')}</span>${card.story.prop ? `<img class="story-card-prop" src="./public/${card.story.prop}" alt="" draggable="false" />` : ''}</span><strong>${card.label}</strong>`
  : cardArt(card)
  ? `<img class="aac-card-art" src="${cardArt(card)}" width="659" height="549" alt="" aria-hidden="true" draggable="false" />`
  : `
    <span class="symbol" aria-hidden="true">${symbolArt(card)}</span>
    <strong>${card.label}</strong>
  `

const minigames = attachMinigames({
  getSharedRound: () => sharedRound,
  game: elements.game, stage: document.querySelector('#minigame-stage'), layer: document.querySelector('#minigame'),
  audio, reducedMotion,
  speak: word => speech.speak(word),
  // A game in two parts changes its instructions for the second.
  copy: (prompt, hint) => { renderWords(elements.challengePrompt, prompt); renderWords(elements.challengeHint, hint) },
  face: id => cardMarkup(cards[id]), hasArt: id => Boolean(cardArt(cards[id])),
  characterImage: () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(mascot.exportSvg())}`,
  focus: element => gameFocus.move(element),
  // A timed game waits while the map, the menu or the chapter checklist covers it.
  isPaused: () => 'mapOpen' in elements.game.dataset || Boolean(document.querySelector('#game-menu-panel:not([hidden]), #chapter-goals:not([hidden]):not(.is-leaving)')),
})

const clearDropTarget = () => {
  document.querySelector('.message-slot.is-drop-target')?.classList.remove('is-drop-target')
}

const showDropTarget = target => {
  clearDropTarget()
  target?.classList.add('is-drop-target')
}

const dropCardAt = (cardId, messageIndex) => {
  if (busy || !cards[cardId]) return
  const next = placeCard(state, cardId, messageIndex)
  if (next === state) return
  state = next
  renderChallenge()
  publish()
  audio.play('card-place')
  speech.speak(cards[cardId].label.toLowerCase())
}

const finishTouchDrag = event => {
  if (!touchDrag || event.pointerId !== touchDrag.pointerId) return
  if (touchDrag.ghost) {
    event.preventDefault()
    if (event.type === 'pointerup' && touchDrag.target) dropCardAt(touchDrag.cardId, Number(touchDrag.target.dataset.slotIndex))
    suppressCardClickUntil = performance.now() + 350
  }
  touchDrag.ghost?.remove()
  clearDropTarget()
  touchDrag = null
}

const makeDraggable = (element, cardId) => {
  element.draggable = true

  element.addEventListener('dragstart', event => {
    if (busy) {
      event.preventDefault()
      return
    }
    draggedCardId = cardId
    suppressCardClickUntil = Number.POSITIVE_INFINITY
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', cardId)
    requestAnimationFrame(() => element.classList.add('is-dragging'))
  })

  element.addEventListener('dragend', () => {
    draggedCardId = null
    suppressCardClickUntil = performance.now() + 250
    element.classList.remove('is-dragging')
    clearDropTarget()
  })

  element.addEventListener('pointerdown', event => {
    if (busy || event.pointerType === 'mouse') return
    touchDrag = {
      cardId,
      pointerId: event.pointerId,
      source: element,
      startX: event.clientX,
      startY: event.clientY,
      ghost: null,
      target: null,
    }
    element.setPointerCapture(event.pointerId)
  })

  element.addEventListener('pointermove', event => {
    if (!touchDrag || event.pointerId !== touchDrag.pointerId) return
    const distance = Math.hypot(event.clientX - touchDrag.startX, event.clientY - touchDrag.startY)
    if (!touchDrag.ghost && distance < 9) return
    if (!touchDrag.ghost) {
      const rect = element.getBoundingClientRect()
      touchDrag.ghost = element.cloneNode(true)
      touchDrag.ghost.removeAttribute('id')
      touchDrag.ghost.removeAttribute('disabled')
      touchDrag.ghost.setAttribute('aria-hidden', 'true')
      touchDrag.ghost.tabIndex = -1
      touchDrag.ghost.classList.add('drag-ghost')
      touchDrag.ghost.style.width = `${rect.width}px`
      touchDrag.ghost.style.height = `${rect.height}px`
      document.body.append(touchDrag.ghost)
      element.classList.add('is-dragging')
      suppressCardClickUntil = Number.POSITIVE_INFINITY
    }

    event.preventDefault()
    touchDrag.ghost.style.left = `${event.clientX}px`
    touchDrag.ghost.style.top = `${event.clientY}px`
    touchDrag.target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.message-slot') ?? null
    showDropTarget(touchDrag.target)
  })

  element.addEventListener('pointerup', event => {
    element.classList.remove('is-dragging')
    finishTouchDrag(event)
  })
  element.addEventListener('pointercancel', event => {
    element.classList.remove('is-dragging')
    finishTouchDrag(event)
  })
}

const messageHint = attachMessageHint({
  button: document.querySelector('#message-hint'),
  getChallenge: () => challenges[state.challengeIndex],
  getMessage: () => state.message,
  canEdit: () => !busy && elements.game.dataset.phase === 'play',
  render: () => renderMessage([...elements.messageSlots.querySelectorAll('.is-wrong')].map(slot => Number(slot.dataset.slotIndex))),
})

const renderMessage = (wrongIndices = []) => {
  const challenge = challenges[state.challengeIndex]
  const scrollLeft = elements.messageSlots.scrollLeft
  const previousCards = [...elements.messageSlots.children].map(slot => slot.querySelector('[data-card-id]')?.dataset.cardId)
  messageHint.sync()
  elements.messageSlots.replaceChildren()
  challenge.target.forEach((_, index) => {
    const cardId = state.message[index]
    const item = document.createElement('li')
    item.className = 'message-slot'
    item.dataset.slotIndex = index
    const role = slotRole(challenge, index)
    item.dataset.role = role
    item.setAttribute('aria-label', `Message slot ${index + 1}, ${role}${challenge.steps ? '' : ' word'}`)
    item.addEventListener('dragover', event => {
      if (busy || !draggedCardId) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      showDropTarget(item)
    })
    item.addEventListener('dragleave', event => {
      if (!item.contains(event.relatedTarget)) item.classList.remove('is-drop-target')
    })
    item.addEventListener('drop', event => {
      event.preventDefault()
      const cardToDrop = event.dataTransfer.getData('text/plain') || draggedCardId
      clearDropTarget()
      dropCardAt(cardToDrop, index)
    })
    if (wrongIndices.includes(index)) item.classList.add('is-wrong')
    if (cardId) {
      const card = cards[cardId]
      item.classList.add('is-filled')
      // Only a card that just arrived plays the placing animation; the rest stay still.
      item.classList.toggle('is-new', cardId !== previousCards[index])
      item.classList.toggle('has-story-art', Boolean(card.story))
      item.classList.toggle('has-card-art', Boolean(cardArt(card)))
      item.style.setProperty('--type-colour', cardTypes[card.type].colour)
      item.innerHTML = `<button type="button" aria-label="${card.label}. Word ${index + 1}.${wrongIndices.includes(index) ? ' Check this word.' : ''} Drag to move, or select to remove.">${cardMarkup(card)}</button>`
      const button = item.querySelector('button')
      button.dataset.cardId = card.id
      button.classList.toggle('has-card-art', Boolean(cardArt(card)))
      button.classList.toggle('has-story-art', Boolean(card.story))
      makeDraggable(button, card.id)
      button.addEventListener('click', () => {
        if (busy || performance.now() < suppressCardClickUntil) return
        state = removeCard(state, index)
        publish()
        audio.play('card-remove')
        renderChallenge()
        speech.speak(card.label.toLowerCase())
      })
    } else {
      item.innerHTML = `<span class="empty-role">${role}</span><span class="empty-label">Choose a word</span>`
    }
    messageHint.apply(item, index, Boolean(cardId))
    elements.messageSlots.append(item)
  })
  elements.messageSlots.scrollLeft = scrollLeft
  const addedIndex = state.message.findIndex((id, index) => id && id !== previousCards[index])
  const addedSlot = elements.messageSlots.children[addedIndex]
  if (addedSlot) {
    const slots = elements.messageSlots
    const left = addedSlot.offsetLeft, right = left + addedSlot.offsetWidth
    if (left < slots.scrollLeft) slots.scrollLeft = left
    else if (right > slots.scrollLeft + slots.clientWidth) slots.scrollLeft = right - slots.clientWidth
  }
}

const renderGrid = () => {
  const scrollLeft = elements.grid.scrollLeft
  elements.grid.replaceChildren()
  state.cardIds.forEach(cardId => {
    const card = cards[cardId]
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'aac-cell'
    button.classList.toggle('has-story-art', Boolean(card.story))
    button.dataset.cardId = card.id
    button.classList.toggle('has-card-art', Boolean(cardArt(card)))
    button.style.setProperty('--type-colour', cardTypes[card.type].colour)
    button.disabled = busy || state.message.includes(card.id)
    button.setAttribute('aria-label', `${card.label}, ${cardTypes[card.type].label}. Drag to a message slot or select to add.`)
    button.innerHTML = cardMarkup(card)
    makeDraggable(button, card.id)
    button.addEventListener('click', () => {
      if (busy || performance.now() < suppressCardClickUntil) return
      const next = addCard(state, card.id)
      if (next === state) return
      state = next
      renderChallenge()
      publish()
      audio.play('card-place')
      speech.speak(card.label.toLowerCase())
    })
    elements.grid.append(button)
  })
  elements.grid.scrollLeft = scrollLeft
}

symbolSet.subscribe(() => {
  if (elements.game.dataset.phase !== 'play') return
  renderMessage([...elements.messageSlots.querySelectorAll('.is-wrong')].map(slot => Number(slot.dataset.slotIndex)))
  renderGrid()
})

const renderChallenge = (wrongIndices = []) => {
  const restoreFocus = gameFocus.preserveCards()
  clearReactions()
  const challenge = challenges[state.challengeIndex]
  updateChapterHeader(challenge)
  elements.game.dataset.phase = 'play'
  setScene(challenge.startScene)
  elements.messageHud.hidden = false
  elements.challengeNumber.textContent = `Message ${challenge.chapterStep + 1} of ${challenge.chapterLength}`
  renderWords(elements.challengePrompt, challenge.prompt)
  renderWords(elements.challengeHint, challenge.hint)
  elements.cellCount.textContent = `${challenge.cardIds.length} mixed cells`
  elements.doButton.disabled = busy || !messageIsFull(state)
  const nextSlot = state.message.findIndex(cardId => !cardId) + 1
  elements.status.textContent = messageIsFull(state) ? 'Message ready. Make Squidly do it.' : `Drag or select word ${nextSlot} of ${challenge.target.length}.`
  renderMessage(wrongIndices)
  renderGrid()
  restoreFocus()
  messageTools.sync()
  const animation = challenge.chapterStep === 2 ? 'thinking' : 'listening'
  if (mascot.getState().animationKey !== animation) mascot.play(animation)
}

// A mini-game takes a message's place. Its instructions show where a message
// task's do; the game itself takes the scene.
const playMinigame = challenge => {
  clearReactions()
  updateChapterHeader(challenge)
  elements.game.dataset.phase = 'game'
  setScene(challenge.startScene)
  elements.messageHud.hidden = false
  elements.challengeNumber.textContent = `Mini-game, step ${challenge.chapterStep + 1} of ${challenge.chapterLength}`
  renderWords(elements.challengePrompt, challenge.prompt)
  renderWords(elements.challengeHint, challenge.hint)
  mascot.play('curious')
  if (sharedRound) {
    sharedRound.data = sharedRound.incoming ?? { seed: crypto.getRandomValues(new Uint32Array(1))[0], try: 0 }
    sharedRound.incoming = null
  }
  minigames.start(challenge, () => completeMinigame(challenge))
}

const startChallenge = () => {
  busy = false
  const challenge = challenges[state.challengeIndex]
  // An open checklist holds a mini-game still, so it leaves at once for one.
  chapterGoals.hide(Boolean(challenge.game))
  minigames.stop()
  audio.setMusic(musicForChallenge(challenge))
  if (challenge.game) { playMinigame(challenge); return }
  renderChallenge()
  gameFocus.move(elements.grid.querySelector('button:not(:disabled)'))
}

const showActionDialogue = text => {
  showDialogue('Squidly', text)
  elements.continueButton.hidden = true
}

const hideActionDialogue = () => {
  elements.continueButton.hidden = false
  hideDialogue()
}

const submitMessage = async () => {
  if (busy || !messageIsFull(state)) return
  speech.cancel()
  jelly.cancel()
  clearReactions()
  publish('do')
  const result = checkMessage(state)
  state = result.state
  if (!result.correct) {
    renderChallenge(result.wrongIndices)
    elements.status.textContent = 'That message changed the action. Tap a highlighted word to replace it.'
    feedbackLine = retryLine(challenges[state.challengeIndex], state.message, state.attempts)
    showRetry()
    gameFocus.move(elements.continueButton)
    audio.play('retry')
    return
  }

  busy = true
  const actionRun = cinematicRun
  const challenge = challenges[state.challengeIndex]
  elements.game.dataset.phase = 'action'
  messageHint.sync()
  messageTools.sync()
  elements.doButton.disabled = true
  elements.grid.querySelectorAll('button').forEach(button => { button.disabled = true })
  audio.play('success')
  chapterGoals.check(state.challengeIndex)
  if (challenge.id === 'get-compass' && !reducedMotion) {
    hideDialogue()
    await wait(550)
    const finished = await playPropAction(challenge.id, {
      isCurrent: () => actionRun === cinematicRun,
      scene: setScene, pose: name => mascot.play(name), sound: name => audio.play(name), wait,
    })
    if (!finished) return
    showActionDialogue(challenge.successLine)
    await wait(700)
  } else if (challenge.id === 'plan-tide-crossing' && !reducedMotion) {
    hideDialogue()
    setScene('chapter4-opening-gate')
    await wait(550)
    if (actionRun !== cinematicRun) return
    audio.play('rock')
    await wait(1800)
    if (actionRun !== cinematicRun) return
    setScene('chapter4-crossed')
    await wait(500)
    if (actionRun !== cinematicRun) return
    showActionDialogue(challenge.successLine)
    await wait(700)
  } else if (challenge.id === 'move-rock' && !reducedMotion) {
    hideDialogue()
    await wait(550)
    const finished = await playRockAction({
      isCurrent: () => actionRun === cinematicRun,
      scene: setScene, pose: name => mascot.play(name), sound: name => audio.play(name), wait,
    })
    if (!finished) return
    showActionDialogue(challenge.successLine)
    await wait(700)
  } else if (!(await celebrate(challenge, actionRun))) return
  // A reset invalidates the pending action as well as any running cinematic.
  if (actionRun !== cinematicRun) return
  finishTask(challenge)
}

// The success scene, its line and its sound. Resolves false if a reset cut it short.
const celebrate = async (challenge, actionRun) => {
  setScene(challenge.successScene)
  showActionDialogue(challenge.successLine)
  mascot.play(challenge.chapterStep === challenge.chapterLength - 1 ? 'celebrate' : 'proud')
  const actionSound = ({ 'get-light': 'light', 'move-rock': 'rock', 'find-cave': 'swim', 'enter-cave': 'swim', 'open-echo-gate': 'gate-rumble', 'get-compass': 'light' })[challenge.id]
  // Let the notes of the shared confirmation chime land before the scene's own sound.
  const soundLead = actionSound ? 550 : 0
  if (actionSound) {
    await wait(soundLead)
    if (actionRun !== cinematicRun) return false
    audio.play(actionSound)
  }
  await wait((reducedMotion ? 850 : 1800) - soundLead)
  return true
}

const finishTask = (challenge, offset = 0) => {
  hideActionDialogue()

  completedMessages = state.challengeIndex + 1

  const nextState = advanceChallenge(state)
  if (nextState) state = nextState
  if (challenge.nextCutscene === 'chapter-transition') playChapterTransition(offset)
  else startCutscene(challenge.nextCutscene)
}

// A finished mini-game ends the way a correct message does.
const completeMinigame = async challenge => {
  busy = true
  const actionRun = cinematicRun
  minigames.stop()
  elements.game.dataset.phase = 'action'
  audio.setMusic('game')
  audio.play('success')
  chapterGoals.check(state.challengeIndex)
  if (challenge.id === 'open-echo-gate' && !reducedMotion) {
    // The lock is solved: the gate rumbles and rolls open.
    await wait(550)
    const finished = await playPropAction(challenge.id, {
      isCurrent: () => actionRun === cinematicRun,
      scene: setScene, pose: name => mascot.play(name), sound: name => audio.play(name), wait,
    })
    if (!finished) return
    showActionDialogue(challenge.successLine)
    await wait(700)
  } else if (!(await celebrate(challenge, actionRun))) return
  if (actionRun !== cinematicRun) return
  finishTask(challenge)
}

const showChapterComplete = () => {
  const challenge = challenges[state.challengeIndex]
  const chapter = chapters[challenge.chapterIndex]
  elements.game.dataset.phase = 'complete'
  elements.progressBar.style.width = '100%'
  elements.progressLabel.textContent = 'Complete'
  elements.complete.hidden = false
  elements.skipButton.hidden = true
  elements.completeLabel.textContent = 'Journey complete'
  elements.completeTitle.textContent = 'Home, together.'
  elements.completeCopy.textContent = chapter.number === 3
    ? 'The compass revealed a glowing route through the tidal garden.'
    : 'You guided Squidly home, helped a friend, and told the story of your journey.'
  hideDialogue()
  mascot.play('celebrate')
  audio.play('success')
  gameFocus.move(elements.replay)
}

const restartChapter = () => {
  seaBubbles.reset()
  clearReactions()
  pokeCount = 0
  speech.cancel()
  audio.reset('cinematic')
  jelly.cancel()
  busy = false
  state = createChapterState()
  completedMessages = 0
  messageHint.reset()
  cinematicRun += 1
  elements.cinematic.hidden = true
  elements.complete.hidden = true
  elements.continueButton.hidden = false
  elements.progressBar.style.width = '0%'
  elements.progressLabel.textContent = 'Into the Cave'
  playChapterCinematic('chapter1')
  publish()
}

elements.continueButton.addEventListener('click', advanceCutsceneBeat)
// A line of dialogue also goes on with Enter or Space, so its arrow need not be clicked or tabbed to.
document.addEventListener('keydown', event => {
  if (send && event.key === ' ') return
  if (!isFreePress(event) || elements.dialogue.hidden || elements.continueButton.hidden || elements.game.inert ||
    document.querySelector('dialog[open], #game-menu-panel:not([hidden])')) return
  event.preventDefault()
  elements.continueButton.click()
})
elements.skipButton.addEventListener('click', skipCurrentCutscene)
elements.doButton.addEventListener('click', submitMessage)
elements.restart.addEventListener('click', restartChapter)
elements.replay.addEventListener('click', restartChapter)

const mascotHost = document.querySelector('#mascot-host')
mascotHost.setAttribute('role', 'button')
mascotHost.setAttribute('tabindex', '0')
mascotHost.setAttribute('aria-label', 'Poke Squidly')
mascotHost.addEventListener('click', event => {
  if (jelly.consumeClick(event)) return
  if (event.detail === 0 || event.target.closest('path') || event.target === mascotHost) pokeSquidly()
})
mascotHost.addEventListener('keydown', event => {
  if (send && event.key === ' ') return
  if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
    event.preventDefault()
    pokeSquidly()
  }
})

const startChapterFromMap = chapterIndex => {
  const firstTask = challenges.findIndex(challenge => challenge.chapterIndex === chapterIndex)
  if (firstTask < 0) return
  cinematicRun += 1
  seaBubbles.reset()
  clearReactions()
  speech.cancel()
  jelly.cancel()
  busy = false
  state = createChapterState(firstTask)
  messageHint.reset()
  completedMessages = firstTask
  elements.complete.hidden = true
  updateChapterHeader(challenges[firstTask])
  playChapterCinematic(`chapter${chapterIndex + 1}`)
  publish('map')
}

const startLessonFromMap = challengeIndex => {
  const challenge = challenges[challengeIndex]
  if (!challenge) return
  if (challenge.chapterStep === 0) { startChapterFromMap(challenge.chapterIndex); return }
  cinematicRun += 1
  seaBubbles.reset()
  clearReactions()
  speech.cancel()
  jelly.cancel()
  busy = false
  state = createChapterState(challengeIndex)
  messageHint.reset()
  completedMessages = challengeIndex
  // Close whatever scene the map interrupted, such as a cutscene's speech bubble.
  hideDialogue()
  elements.skipButton.hidden = true
  elements.cinematic.hidden = true
  elements.complete.hidden = true
  startChallenge()
  publish('map')
}

const journey = attachJourneyMap({
  game: elements.game,
  getCharacterImage: () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(mascot.exportSvg())}`,
  devMode: journeyDevEnabled(location),
  getProgress: () => ({ challengeIndex: state.challengeIndex, completedMessages,
    closingCutscene: elements.game.dataset.phase === 'cutscene' ? cutsceneName : '',
  }),
  canOpen: () => gameStarted && !busy && !touchDrag && !draggedCardId,
  onOpen: () => { speech.cancel(); jelly.cancel(); finishPoke() },
  onChapterStart: startChapterFromMap,
  onLessonStart: startLessonFromMap,
})

attachStartScreen({
  screen: document.querySelector('#start-screen'),
  button: document.querySelector('#start-button'),
  status: document.querySelector('#start-status'),
  game: elements.game,
  prepare: () => prepareOpening(elements.game),
  unlock: () => {
    gameStarted = true
    audio.setMusic('cinematic')
    audio.unlock()
  },
  start: () => {
    if (elements.game.dataset.phase !== 'ready') return
    playChapterCinematic('chapter1')
    publish()
  },
})

const receiveState = (value, initial) => {
  if (!validState(value)) return
  const { at, task, done, message, attempts, scene, line, act, round } = value
  const age = Math.max(0, Date.now() - value.time)
  const same = task === state.challengeIndex && at === elements.game.dataset.phase
  if (!gameStarted || elements.game.inert) {
    gameStarted = true
    document.querySelector('#start-screen').hidden = true
    elements.game.inert = false
    audio.setMusic(at === 'cinematic' ? 'cinematic' : musicForChallenge(challenges[task]))
    audio.unlock()
  }
  if (same && at === 'game' && act !== 'map') {
    const current = sharedRound.data
    if (round.try < current.try) return
    if (current.seed === round.seed && current.try === round.try && minigames.sync(round)) return
  }
  if (act === 'map' && 'mapOpen' in elements.game.dataset) journey.close()
  // Rebuilding a card under an active drag can detach its pointer handlers.
  if (touchDrag || draggedCardId) {
    touchDrag?.ghost?.remove()
    touchDrag = draggedCardId = null
    suppressCardClickUntil = 0
    clearDropTarget()
  }
  const previous = same ? state.message : []
  state = { ...createChapterState(task), message, attempts }
  completedMessages = done
  if (!same || at !== 'play') {
    cinematicRun += 1
    busy = false
    speech.cancel()
    jelly.cancel()
    clearReactions()
    hideDialogue()
    minigames.stop()
    messageHint.reset()
    elements.complete.hidden = elements.cinematic.hidden = elements.skipButton.hidden = true
    updateChapterHeader(challenges[task])
  }
  if (at === 'cinematic') { playChapterCinematic(scene, age); return }
  if (at === 'complete') {
    elements.messageHud.hidden = true
    setScene(cutscenes['journey-retelling'].at(-1).scene)
    showChapterComplete()
    return
  }
  if (at === 'cutscene') {
    audio.setMusic('game')
    if (same && scene === cutsceneName) {
      cutsceneIndex = line
      showCutsceneBeat()
      return
    }
    startCutscene(scene, false, line)
    return
  }
  if (at === 'game') sharedRound.incoming = round
  if (same && at === 'play' && act !== 'map') renderChallenge()
  else startChallenge()
  if (act === 'do') {
    if (initial && age > 2000 && checkMessage(state).correct) finishTask(challenges[task], age - 1800)
    else submitMessage()
  } else if (same && at === 'play' && !act) {
    const id = message.find((id, i) => id && id !== previous[i])
    const removed = previous.find(id => id && !message.includes(id))
    speech.cancel()
    audio.play(id ? 'card-place' : 'card-remove')
    if (id || removed) speech.speak(cards[id || removed].label.toLowerCase())
  }
}

if (window.SquidlyAPI) {
  const api = window.SquidlyAPI
  attachAccess(api, document)
  sharedRound = { publish: () => publish() }
  api.addSessionInfoListener(info => { sharedRound.role = info.user })
  const context = () => [state.challengeIndex, elements.game.dataset.phase,
    elements.game.dataset.phase === 'cutscene' ? cutsceneName + cutsceneIndex : '', ...state.message].join('/')
  const sound = shareSound(audio, speech, document, context, (...args) => send?.(...args))
  send = connectSession(api, { ...sound, state: receiveState })
}
