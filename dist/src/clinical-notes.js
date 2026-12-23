// Source summaries checked 2026-09-29. Task mappings below are design proposals,
// not findings from the cited studies. No source evaluated this game.
export const clinicalSources = {
  aac: {
    label: 'ASHA: Augmentative and Alternative Communication', kind: 'Practice guidance',
    url: 'https://www.asha.org/Practice-Portal/Professional-Issues/Augmentative-and-Alternative-Communication/',
    summary: 'Describes functional communication, symbol/display assessment, partner modeling and support for multiple communication methods.',
    boundary: 'Supports the broad approach, not this game’s tasks, fixed answers or effectiveness.',
  },
  cp: {
    label: 'NICE NG62: Communication, recommendations 1.9.7–1.9.10', kind: 'Clinical guideline: cerebral palsy, under 25s',
    url: 'https://www.nice.org.uk/guidance/ng62/chapter/Recommendations#communication-systems',
    summary: 'Recommends considering AAC, individualising support, reviewing suitability and training communication partners.',
    boundary: 'A cerebral palsy diagnosis alone does not establish suitability for this game. Access and communication needs require individual review.',
  },
  modeling: {
    label: 'Binger & Light (2007): Aided AAC modeling', kind: 'Primary study: five preschool AAC users',
    url: 'https://doi.org/10.1080/07434610600807470',
    summary: 'In a multiple-probe study, an adult modeled two symbols with spoken language during play. Four of five children developed consistent multi-symbol messages.',
    boundary: 'Small sample; one child did not show consistent gains. Adult-led play is not equivalent to our fixed-answer puzzles. Publisher abstract available; full text may require access.',
  },
  narrative: {
    label: 'ASHA: Spoken Language Disorders, Narrative Interventions', kind: 'Practice guidance',
    url: 'https://www.asha.org/practice-portal/clinical-topics/spoken-language-disorders/#treatment',
    summary: 'Describes listener context, story structure, and temporal or causal language as narrative intervention targets.',
    boundary: 'A story-elements quiz is not the same as producing a connected narrative.',
  },
  storyStudy: {
    label: 'Petersen et al. (2022): Narrative language trial', kind: 'Primary study: classroom-randomised trial',
    url: 'https://pubs.asha.org/doi/10.1044/2021_LSHSS-20-00162',
    summary: '686 kindergarten pupils in 28 classrooms took part. A 14-week Story Champs programme produced higher language outcome scores than the comparison condition.',
    boundary: 'This was an adult-delivered programme, not Squidly or a cerebral-palsy-specific AAC game trial. We are not implementing or claiming equivalence to that programme.',
  },
}

export const clinicalChapters = [
  {
    focus: 'Scene-based choices',
    target: 'Across three cave scenes, choose symbols that communicate a response to a visible problem. An arcade mini-game opens the chapter.',
    support: 'Pause at the scene before naming the answer. If needed, discuss the clue or demonstrate a message, then offer another opportunity.',
    observe: 'Note the choice, whether the clue was used, and whether help was needed with the idea, the symbols or selecting them.',
    limit: 'The game also requires two- or three-card combinations. Completion cannot isolate visual attention, receptive language or independent choice-making.',
    rationale: 'A visible problem gives the message a purpose: find a light, clear the way or go inside. The opening mini-game is timed play with no message.',
    sources: ['aac'],
  },
  {
    focus: 'Asking and requesting',
    target: 'Use messages with a partner to ask for help and request an object. A timed pipe puzzle sits between the two requests.',
    support: 'Treat the scene as a conversation. Respond to the learner’s intended message, including a refusal, using their usual communication method.',
    observe: 'Distinguish a spontaneous request from repeating the game’s prompt. Note any help finding the symbols.',
    limit: 'The game accepts scripted combinations. A different meaningful request or a genuine “no” must not be treated as a communication failure. Gate placement adds a separate spatial demand. The pipe puzzle is not a communication task, and the chapter no longer asks for a refusal.',
    rationale: 'Crab responds to requests. Placing the shell then adds a separate object-and-location message.',
    sources: ['aac', 'modeling'],
  },
  {
    focus: 'Combining actions and objects',
    target: 'Communicate what should happen to an object; the final step adds where it should go.',
    support: 'If appropriate, demonstrate a short symbol message with a spoken model. Offer a later turn without immediately supplying the same answer.',
    observe: 'Note which action–object combinations the learner constructs and whether they copy a model or use a combination independently.',
    limit: 'Matching the expected card order is not a test of grammar. The final four-card spatial message is a different demand from the earlier two-card messages.',
    rationale: 'Keeping an object while changing its action lets the learner try different messages and see different consequences.',
    sources: ['modeling', 'aac'],
  },
  {
    focus: 'Explaining and planning',
    target: 'Describe Crab’s stated problem, offer help, and communicate an action order that opens the route.',
    support: 'Discuss what Crab says as well as the scene. Invite an explanation of why the gate must open before swimming through.',
    observe: 'Separate naming a feeling, giving its cause and ordering the actions. Record whether the answer was supplied by the hint.',
    limit: 'These are mixed practice opportunities, not a validated social-inference or working-memory intervention. Crab states the feeling; retry hints can supply the action order.',
    rationale: 'The closed gate gives a reason for Crab’s feeling and for opening before swimming. The research link is indirect.',
    sources: ['narrative', 'aac'],
  },
  {
    focus: 'Story elements and supported retelling',
    target: 'Recall who, what went wrong, feelings, actions and the ending; use these as prompts for telling someone the journey.',
    support: 'After the card questions, invite a connected retelling using the learner’s usual communication method. Offer pictures or a model if useful, then reduce help when appropriate.',
    observe: 'Note which story parts the learner communicates, links between them and the support required. Observe the retelling separately from game completion.',
    limit: 'The game checks fixed card sequences and plays a recap. It does not assess or automatically score a learner-generated retelling. The cited trial did not test this game or a CP-specific AAC population.',
    rationale: 'Familiar events provide prompts for an adult-led retelling. The card answers alone are not a connected story.',
    sources: ['narrative', 'storyStudy'],
  },
]

// Explicit mappings keep every lesson's claim tied to what the current task does.
export const clinicalTasks = {
  'find-cave': ['Mini-game: searching', 'Look around the dark water to find the cave. No message is built.', 'This is play, not communication practice. It is not timed, and a slow search gets a glowing hint. Invite the learner to say or show where to look.'],
  'get-light': ['Choosing a useful object', 'Connect the dark scene with an object that can provide light.', 'Was LIGHT selected from the scene clue or after the answer was modeled?'],
  'move-rock': ['Action and consequence', 'Identify the obstructing rock and communicate moving it away.', 'Separate identifying the obstacle from assembling the three-card message.'],
  'enter-cave': ['Responding to a changed scene', 'Communicate going inside after the entrance clears.', 'Did the learner notice the open route, and what support was needed for INTO?'],
  'ask-crab-for-help': ['Asking for help', 'Direct a help request to Crab.', 'Was a request initiated before a retry hint or an adult model?'],
  'reject-anchor': ['Refusing an offer', 'Communicate that the offered anchor is not wanted for this task.', 'Distinguish a story answer from the learner’s own preference or refusal.'],
  'request-light': ['Requesting an object', 'Communicate a request for the light.', 'Was the object requested independently, after a clue, or after a model?'],
  'open-echo-gate': ['Mini-game: visual problem solving', 'Turn the pipes of the lock so they lead the light to the keyhole before the time runs out. No message is built.', 'Invite the learner to say or show which pipe to turn. The clock adds pressure; a lost round is replayed with more time. Do not read the result as a planning score.'],
  'touch-compass-shell': ['Action–object combination', 'Combine TOUCH with SHELL to make the shell respond.', 'Which part was selected without a model: the action, object, or both?'],
  'shell-pictures': ['Mini-game: matching pairs', 'Turn over two cards at a time and remember where each word is. Every card says its word, and the words were all met in earlier tasks.', 'Do not read the result as a memory score: it also depends on luck and on the access method. After a lost round the cards are shown for a moment before they turn over, with one more miss allowed. Use the map to move on if it is not a fit.'],
  'get-compass': ['Action–object combination', 'Communicate collecting the revealed compass.', 'Note independent selection versus following the hint or model.'],
  'use-compass': ['Action meaning', 'Select USE to make the held compass reveal the route.', 'Check whether USE needed explanation; a successful match does not establish understanding.'],
  'align-compass': ['Adding a location', 'Communicate placing the compass on the rock.', 'Observe ON and ROCK separately from PUT and COMPASS.'],
  'understand-crab': ['Feeling and cause', 'Describe Crab’s stated sadness and the closed gate that caused it.', 'Was the cause explained, or was the narrated answer recalled?'],
  'offer-help': ['Offering help', 'Communicate an offer to help Crab with the problem.', 'Was the offer prompted? Consider a different meaningful response in conversation.'],
  'plan-tide-crossing': ['First and then', 'Communicate opening the gate before swimming through.', 'Can the learner explain the dependency without repeating the supplied hint?'],
  'reef-passage': ['Mini-game: a route, then timing', 'Draw a way through a maze against the clock, then press once at every turn of that way, in time.', 'Timed dragging and well-timed presses do not suit dwell or scanning access. A lost round is replayed with more time or a little slower, and a lost ride can be skipped. Use the map to move on if the maze is not a fit.'],
  'return-home': ['Communicating a destination', 'Tell Squidly to travel home.', 'Treat this as a destination message, not a social-inference task.'],
  'story-character': ['Character and setting', 'Communicate who the story is about and where it began.', 'Observe identifying the character and recalling the starting place separately.'],
  'story-problem': ['The story problem', 'Recall that the current swept Squidly away.', 'Can the learner communicate the event without the answer being named?'],
  'story-feeling': ['A feeling in the story', 'Recall Squidly’s stated feeling after being swept away.', 'Distinguish remembering the dialogue from explaining a feeling and its cause.'],
  'story-route': ['Sequencing story cues', 'Choose familiar AAC symbols for key places, a character and an object, then order them along the route home.', 'Speak tells each chosen symbol as a sentence, in the order chosen, so that a wrong order can be heard as well as seen. Three orders are accepted, because Crab was met twice and two gates were opened. The sentences are the game’s: a correct sequence alone does not demonstrate independent retelling.'],
  'story-help': ['Action versus outcome', 'Recall helping Crab as an action taken during the journey.', 'Can the learner distinguish what Squidly did from how the story ended?'],
  'story-ending': ['Ending and retelling', 'Describe the homecoming, then invite a connected retelling beyond the card task.', 'Listen for links to earlier events; card completion is not a retelling score.'],
}

export const clinicalNote = (chapterIndex, taskId = null) => {
  const chapter = clinicalChapters[chapterIndex]
  if (!chapter) throw new RangeError('Unknown clinical chapter')
  const task = taskId ? clinicalTasks[taskId] : null
  if (taskId && !task) throw new RangeError('Unknown clinical task')
  return { ...chapter, ...(task ? { focus: task[0], target: task[1], observe: task[2] } : {}) }
}

const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
const sourceHTML = id => {
  const source = clinicalSources[id]
  return `<li><small>${escape(source.kind)}</small><a href="${escape(source.url)}" target="_blank" rel="noopener noreferrer">${escape(source.label)} <span aria-hidden="true">↗</span><span class="clinical-sr"> (opens in a new tab)</span></a><p>${escape(source.summary)}</p><p class="clinical-boundary">${escape(source.boundary)}</p></li>`
}

export const clinicalNotesHTML = (chapterIndex, taskId = null) => {
  const note = clinicalNote(chapterIndex, taskId)
  return `<div class="clinical-notes">
    <p class="clinical-status">Proposed practice: clinician review needed</p>
    <h3>${escape(note.focus)}</h3>
    <dl class="clinical-essentials"><dt>What to practise</dt><dd>${escape(note.target)}</dd><dt>Why this activity</dt><dd>${escape(note.rationale)}</dd></dl>
    <p class="clinical-disclaimer">Practice opportunity, not a validated treatment or assessment.</p>
    <details><summary>Supporting this activity</summary><div class="clinical-detail-content"><dl>${[['Adult support', note.support], ['What to observe', note.observe], ['Limits', note.limit]].map(([label, text]) => `<dt>${label}</dt><dd>${escape(text)}</dd>`).join('')}</dl></div></details>
    <details><summary>Rationale &amp; sources <span>${note.sources.length}</span></summary><div class="clinical-detail-content"><p>References inform the design. No clinical outcomes have been established for this game.</p><ul class="clinical-sources">${note.sources.map(sourceHTML).join('')}</ul><small class="clinical-reviewed">Sources checked 29 September 2026.</small></div></details>
    <details><summary>Suitability &amp; access</summary><div class="clinical-detail-content"><p>Choose goals with the learner and their clinician. Keep their usual AAC available. Check access, vision, fatigue and symbol familiarity; selection difficulty is not evidence of poor understanding. These are suggested adult observations, not automated measurements.</p><ul class="clinical-sources">${sourceHTML('cp')}</ul></div></details>
  </div>`
}
