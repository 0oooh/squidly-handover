export const cardTypes = {
  core: { label: 'Core word', colour: '#a96bd5' },
  action: { label: 'Action', colour: '#58a978' },
  relation: { label: 'Position / connection', colour: '#dd9276' },
  object: { label: 'Object', colour: '#e8b543' },
  place: { label: 'Place', colour: '#5c91dd' },
}

export const cards = {
  go: { id: 'go', label: 'GO', type: 'action', symbol: 'go' },
  stop: { id: 'stop', label: 'STOP', type: 'action', symbol: 'stop' },
  wait: { id: 'wait', label: 'WAIT', type: 'action', symbol: 'wait' },
  get: { id: 'get', label: 'GET', type: 'action', symbol: 'get' },
  move: { id: 'move', label: 'MOVE', type: 'action', symbol: 'move' },
  look: { id: 'look', label: 'LOOK', type: 'action', symbol: 'look' },
  touch: { id: 'touch', label: 'TOUCH', type: 'action', symbol: 'touch' },
  open: { id: 'open', label: 'OPEN', type: 'action', symbol: 'open' },
  use: { id: 'use', label: 'USE', type: 'action', symbol: 'use' },
  ask: { id: 'ask', label: 'ASK', type: 'action', symbol: 'ask' },
  put: { id: 'put', label: 'PUT', type: 'action', symbol: 'put' },
  want: { id: 'want', label: 'WANT', type: 'action', symbol: 'want' },
  yes: { id: 'yes', label: 'YES', type: 'core', symbol: 'yes' },
  no: { id: 'no', label: 'NO', type: 'core', symbol: 'no' },
  for: { id: 'for', label: 'FOR', type: 'relation', symbol: 'for' },
  on: { id: 'on', label: 'ON', type: 'relation', symbol: 'on' },
  cave: { id: 'cave', label: 'CAVE', type: 'place', symbol: 'cave' },
  'open-water': { id: 'open-water', label: 'OPEN WATER', type: 'place', symbol: 'water' },
  into: { id: 'into', label: 'INTO', type: 'relation', symbol: 'into' },
  away: { id: 'away', label: 'AWAY', type: 'relation', symbol: 'away' },
  under: { id: 'under', label: 'UNDER', type: 'relation', symbol: 'under' },
  home: { id: 'home', label: 'HOME', type: 'place', symbol: 'home' },
  gate: { id: 'gate', label: 'GATE', type: 'place', symbol: 'gate' },
  light: { id: 'light', label: 'LIGHT', type: 'object', symbol: 'light' },
  rock: { id: 'rock', label: 'ROCK', type: 'object', symbol: 'rock' },
  anchor: { id: 'anchor', label: 'ANCHOR', type: 'object', symbol: 'anchor' },
  shell: { id: 'shell', label: 'SOUND SHELL', type: 'object', symbol: 'shell' },
  crab: { id: 'crab', label: 'CRAB', type: 'object', symbol: 'crab' },
  help: { id: 'help', label: 'HELP', type: 'object', symbol: 'help' },
  pearl: { id: 'pearl', label: 'PEARL', type: 'object', symbol: 'pearl' },
  key: { id: 'key', label: 'KEY', type: 'object', symbol: 'key' },
  compass: { id: 'compass', label: 'COMPASS', type: 'object', symbol: 'compass' },
  first: { id: 'first', label: 'FIRST', type: 'relation', symbol: 'first' },
  then: { id: 'then', label: 'THEN', type: 'relation', symbol: 'then' },
  sad: { id: 'sad', label: 'SAD', type: 'core', symbol: 'sad' },
  happy: { id: 'happy', label: 'HAPPY', type: 'core', symbol: 'happy' },
  because: { id: 'because', label: 'BECAUSE', type: 'relation', symbol: 'because' },
  closed: { id: 'closed', label: 'CLOSED', type: 'core', symbol: 'closed' },
  squidly: { id: 'squidly', label: 'SQUIDLY', type: 'core', symbol: 'squidly' },
  current: { id: 'current', label: 'CURRENT', type: 'object', symbol: 'water' },
  is: { id: 'is', label: 'IS', type: 'core', symbol: 'is' },
  and: { id: 'and', label: 'AND', type: 'relation', symbol: 'and' },
  'entered-cave': { id: 'entered-cave', label: 'Entered the cave', type: 'action', symbol: 'cave', story: { background: 'deep-sea-cave.png' } },
  'asked-crab': { id: 'asked-crab', label: 'Asked Crab for help', type: 'action', symbol: 'crab', story: { background: 'chapter-02-echoing-chamber-clean.webp', prop: 'crab-guide.webp' } },
  'found-compass': { id: 'found-compass', label: 'Found the compass', type: 'action', symbol: 'compass', story: { background: 'chapter-03-tidal-garden.webp', prop: 'compass-prop.webp' } },
  'opened-gate': { id: 'opened-gate', label: 'Opened the gate', type: 'action', symbol: 'open', story: { background: 'tide-gate.webp', position: '80% center' } },
  'reached-home': { id: 'reached-home', label: 'Reached home', type: 'action', symbol: 'home', story: { background: 'home-reef.webp', position: '85% center' } },
}

export const chapters = [
  {
    id: 'into-the-cave',
    number: 1,
    title: 'Into the Cave',
    practiceFocus: 'Look & Choose',
    openingCutscene: 'opening',
    // Fixed left-to-right order: actions, connections, places, objects.
    board: ['go', 'get', 'move', 'into', 'away', 'cave', 'light', 'rock'],
    challenges: [
      {
        id: 'find-cave', game: 'cave', milestone: 'Find shelter', practice: 'Look around the dark water and find a safe place.',
        prompt: 'Look for shelter.', hint: 'It is too dark to see far. Look around to find a safe place.',
        startScene: 'choice', successScene: 'approach',
        successLine: 'A cave! That looks safe. Let’s go!', nextCutscene: 'at-cave',
      },
      {
        id: 'get-light', milestone: 'Find a light', practice: 'Notice the darkness and choose an object that helps Squidly see.', prompt: 'Look inside the cave.', hint: 'It is too dark to see. Which object would help?',
        target: ['get', 'light'], cardIds: ['go', 'get', 'move', 'into', 'cave', 'light', 'rock'], startScene: 'dark', successScene: 'lit',
        successLine: 'Much better. Now I can see!', nextCutscene: 'blocked',
        retry: {
          hint: 'It’s too dark! Can you help me get a light?',
          cards: { rock: 'A rock won’t help me see. What could brighten the cave?', anchor: 'An anchor won’t help me see! What could brighten the cave?', shell: 'That shell might make a sound, but I need to see!', look: 'My eyes are open… but it’s still dark. What could help?', wait: 'Waiting won’t make it brighter! What could help me see?' },
        },
      },
      {
        id: 'move-rock', milestone: 'Clear the way', practice: 'Find the visible obstacle and choose an action for it.', prompt: 'Look at the entrance.', hint: 'What is blocking the path? Choose how to clear it.',
        target: ['move', 'rock', 'away'], cardIds: ['go', 'get', 'move', 'away', 'cave', 'light', 'rock'], startScene: 'blocked', successScene: 'clear',
        successLine: 'The path is clear!', nextCutscene: 'path-clear',
        retry: {
          hint: 'The rock is in the way. Help me move it away from the entrance.',
          cards: { touch: 'A little touch won’t clear the path. How can we shift that rock?', under: 'I can’t squeeze under it! How can we clear the entrance?', anchor: 'It’s the rock that’s blocking me. What can we do with it?' },
        },
      },
      {
        id: 'enter-cave', milestone: 'Go inside', practice: 'Notice that the route changed and choose where to go next.', prompt: 'Look for the open way.', hint: 'The path is clear. Where should Squidly go now?',
        target: ['go', 'into', 'cave'], cardIds: ['go', 'get', 'move', 'into', 'cave', 'light', 'rock'], startScene: 'clear', successScene: 'entering',
        successLine: 'I’m going in!', nextCutscene: 'chapter-transition',
        retry: {
          hint: 'The entrance is clear. Help me go into the cave!',
          cards: { home: 'I’d love to go home! First, how do I get inside this cave?', under: 'Not under the cave! I need to get inside.', stop: 'We’ve cleared the path! Shall we go inside?', 'open-water': 'Back to that strong current? I’d rather try the cave!' },
        },
      },
    ],
  },
  {
    id: 'echoing-chamber',
    number: 2,
    title: 'The Echoing Chamber',
    practiceFocus: 'Ask, Want & Reject',
    openingCutscene: 'chapter2-opening',
    board: ['no', 'ask', 'want', 'for', 'crab', 'help', 'light', 'anchor'],
    challenges: [
      {
        id: 'ask-crab-for-help', milestone: 'Ask for help', practice: 'Ask someone for help when you cannot continue alone.',
        prompt: 'Who could help us?', hint: 'The gate is shut. Crab knows this chamber. What could you ask?',
        target: ['ask', 'crab', 'for', 'help'], cardIds: ['no', 'ask', 'want', 'for', 'crab', 'help', 'light'], startScene: 'chapter2-arrival', successScene: 'chapter2-help',
        successLine: 'Crab, can you help me?', nextCutscene: 'crab-offers',
        retry: { cue: 'Crab is waiting to hear from us. What could I ask?', hint: 'Try asking Crab for help: ASK, CRAB, FOR, HELP.', cards: { want: 'Before choosing an object, I need to ask someone for help.' } },
      },
      {
        id: 'reject-anchor', milestone: 'Say no to an offer', practice: 'Tell Crab when the offered object is not what you need.',
        prompt: 'Is that what we need?', hint: 'Crab offered a heavy anchor. A broken lock will not open the gate. What will you say?',
        target: ['no', 'anchor'], cardIds: ['no', 'ask', 'want', 'crab', 'help', 'light', 'anchor'], startScene: 'chapter2-anchor', successScene: 'chapter2-anchor-away',
        successLine: 'No anchor. We must not break the lock.', nextCutscene: 'right-tool',
        retry: { cue: 'This anchor would only break the lock. I can say no.', hint: 'Tell Crab NO ANCHOR. Then we can ask for something else.', cards: { want: 'You are asking for it. In this story, I need to turn this offer down.' } },
      },
      {
        id: 'request-light', milestone: 'Ask for an object', practice: 'Choose a useful object and tell Crab that you want it.',
        prompt: 'What would you like?', hint: 'The pipes in the lock carry light, and Squidly’s light went out. Ask Crab for what we need.',
        target: ['want', 'light'], cardIds: ['no', 'ask', 'want', 'crab', 'help', 'light', 'anchor'], startScene: 'chapter2-light-choice', successScene: 'chapter2-light-given',
        successLine: 'I want the light, please.', nextCutscene: 'at-gate',
        retry: { cue: 'The lock is dark. Which of Crab’s things could make it glow?', hint: 'Ask Crab for the light with WANT LIGHT.', cards: { no: 'That tells Crab no. How can I ask for the object I want?', anchor: 'We said no to the anchor. What else could I ask for?' } },
      },
      {
        id: 'open-echo-gate', game: 'pipes', milestone: 'Open the gate', practice: 'Turn the pipes of the lock against the clock until they lead the light to the keyhole.',
        prompt: 'Make a path for the light!', hint: 'Tap a pipe to turn it. Lead the light to the keyhole before it goes out.',
        startScene: 'chapter2-gate', successScene: 'chapter2-gate-open',
        successLine: 'The lock is open. The gate is turning!', nextCutscene: 'chapter2-ending',
      },
    ],
  },
  {
    id: 'compass-shell',
    number: 3,
    title: 'The Compass Shell',
    practiceFocus: 'Action & Object',
    openingCutscene: 'chapter3-opening',
    board: ['touch', 'open', 'get', 'use', 'put', 'on', 'shell', 'compass', 'rock'],
    challenges: [
      {
        id: 'touch-compass-shell', milestone: 'Choose an action', practice: 'Combine an action with the object you want to affect.',
        prompt: 'How can we wake it?', hint: 'The giant shell is still. Try a gentle touch to get its attention.',
        target: ['touch', 'shell'], cardIds: ['touch', 'open', 'get', 'use', 'shell', 'compass', 'rock'], startScene: 'chapter3-shell', successScene: 'chapter3-shell-awake',
        successLine: 'The shell is humming!', nextCutscene: 'shell-awake',
        retry: { cue: 'The shell has not noticed us yet. It needs a gentle touch first.', hint: 'Choose TOUCH SHELL to wake it.', cards: { open: 'It is still asleep. Let’s get its attention before opening it.', rock: 'That is the rock. Which object are we trying to wake?' } },
      },
      {
        id: 'shell-pictures', game: 'pairs',
        // Four are dealt in each round: words met so far, with pictures that are easy to tell apart.
        words: ['go', 'cave', 'light', 'rock', 'no', 'ask', 'want', 'crab', 'help', 'anchor', 'touch', 'open'],
        milestone: 'Match the pairs', practice: 'Turn over two cards at a time, and remember where each word is.',
        prompt: 'Match the pairs!', hint: 'Turn over two cards at a time. Every pair opens the shell a little more.',
        startScene: 'chapter3-shell-awake', successScene: 'chapter3-shell-open',
        successLine: 'It opened—there’s a compass inside!', nextCutscene: 'compass-revealed',
      },
      {
        id: 'get-compass', milestone: 'Choose what to take', practice: 'Combine a collecting action with the object you need.',
        prompt: 'What should we take?', hint: 'There is a small compass inside. We will need it on our journey.',
        target: ['get', 'compass'], cardIds: ['touch', 'open', 'get', 'use', 'shell', 'compass', 'rock'], startScene: 'chapter3-shell-open', successScene: 'chapter3-compass-held',
        successLine: 'I’ve got the compass!', nextCutscene: 'compass-held',
        retry: { cue: 'The shell is open. I need to take the useful object inside it.', hint: 'Tell me GET COMPASS so I can carry it.', cards: { shell: 'The whole shell is too big to carry! What is inside it?', open: 'It is open already. How can I take what we found?' } },
      },
      {
        id: 'use-compass', milestone: 'Use what you found', practice: 'Choose a new action for an object you already have.',
        prompt: 'How can it guide us?', hint: 'Squidly is holding the compass. Having it is only the beginning.',
        target: ['use', 'compass'], cardIds: ['touch', 'open', 'get', 'use', 'shell', 'compass', 'rock'], startScene: 'chapter3-compass-held', successScene: 'chapter3-route-revealed',
        successLine: 'The compass is pointing to that flat stone!', nextCutscene: 'marker-found',
        retry: { cue: 'I already have the compass. Now I need to use it to find the way.', hint: 'Keep COMPASS and choose USE.', cards: { get: 'I am holding it already. What can I do with it now?', shell: 'The compass is our guide now, not the shell.' } },
      },
      { id: 'align-compass', milestone: 'Add a place', practice: 'Extend an action–object message by saying where it goes.',
        prompt: 'Where should we put it?', hint: 'The compass points to a round socket on the flat rock.',
        target: ['put', 'compass', 'on', 'rock'], cardIds: ['get', 'use', 'put', 'on', 'shell', 'compass', 'rock'], startScene: 'chapter3-route-revealed', successScene: 'chapter3-marker-lit',
        successLine: 'The route is clear. Now I know where to go!', nextCutscene: 'chapter3-ending',
        retry: { cue: 'Match the compass to the socket. Tell me both the object and its place.', hint: 'Try PUT COMPASS ON ROCK.', cards: { shell: 'The round socket is on the rock, not on the shell.' } } },
    ],
  },
  {
    id: 'tide-gate', number: 4, title: 'The Way Across', practiceFocus: 'Feelings & Sequence', openingCutscene: 'chapter4-opening',
    board: ['sad', 'happy', 'closed', 'open', 'go', 'because', 'first', 'then', 'gate', 'home', 'crab', 'help'],
    challenges: [
      { id: 'understand-crab', milestone: 'A feeling and why', practice: 'Describe Crab’s feeling and connect it to the problem Crab told you.',
        prompt: 'How does Crab feel, and why?', hint: 'Listen to Crab’s words and look at what is keeping Crab from home.',
        target: ['crab', 'sad', 'because', 'gate', 'closed'], cardIds: ['sad', 'happy', 'closed', 'because', 'gate', 'crab', 'help'], startScene: 'chapter4-arrival', successScene: 'chapter4-understood',
        successLine: 'You are sad because the gate is closed.', nextCutscene: 'crab-understood',
        retry: { cue: 'Crab said they miss home. What is in the way?', hint: 'Crab feels SAD BECAUSE the GATE is CLOSED.', cards: { happy: 'Crab told us they feel sad. What is stopping them from going home?' } } },
      { id: 'offer-help', milestone: 'Offer help', practice: 'Respond to someone’s problem with an offer of help.',
        prompt: 'What could you say to Crab?', hint: 'Crab cannot lift the gate alone. You do not have to leave your friend behind.',
        target: ['help', 'crab'], cardIds: ['sad', 'happy', 'open', 'go', 'gate', 'crab', 'help'], startScene: 'chapter4-understood', successScene: 'chapter4-ready',
        successLine: 'I can help you, Crab. Let’s find a way together.', nextCutscene: 'tide-plan',
        retry: { cue: 'Crab helped me before. Now there are two of us to lift the gate.', hint: 'Offer HELP to CRAB.', cards: {} } },
      { id: 'plan-tide-crossing', milestone: 'What happens first?', practice: 'Plan two actions in an order that lets you pass the gate.',
        prompt: 'What is our two-step plan?', hint: 'The gate is in the way. What must happen first, and what comes next?',
        target: ['first', 'open', 'gate', 'then', 'go'], cardIds: ['closed', 'open', 'go', 'first', 'then', 'gate', 'home'], startScene: 'chapter4-ready', successScene: 'chapter4-crossed',
        successLine: 'The gate is open. Now we can go through!', nextCutscene: 'tide-crossed',
        retry: { cue: 'If I swim now, the gate will stop me. What has to change?', hint: 'FIRST OPEN GATE, THEN GO. Opening makes room to swim.', order: 'If I go before opening the gate, I cannot pass. Try a different order: open first, then go.', cards: {} } },
      { id: 'reef-passage', game: 'maze', milestone: 'Find the way and ride it', practice: 'Draw a way through a maze against the clock, then press in time at every turn to ride the current along it.',
        prompt: 'Find the way to the warm light!', hint: 'Drag Squidly through the reef, or use the arrow keys.',
        ride: { prompt: 'Now ride the current!', hint: 'Tap, or press Space, each time Squidly reaches a turn.' },
        startScene: 'chapter4-crossed', successScene: 'chapter4-crossed',
        successLine: 'We made it through together!', nextCutscene: 'crab-thanks' },
      { id: 'return-home', milestone: 'Choose a destination', practice: 'Tell Squidly where to go after helping Crab.',
        prompt: 'Where shall we go now?', hint: 'Beyond the passage is the reef Squidly remembers.',
        target: ['go', 'home'], cardIds: ['happy', 'open', 'go', 'gate', 'home', 'crab', 'help'], startScene: 'chapter4-crossed', successScene: 'chapter4-homeward',
        successLine: 'Home! I remember that warm doorway.', nextCutscene: 'chapter4-ending',
        retry: { cue: 'That warm doorway looks familiar. Where have I wanted to go all along?', hint: 'Tell me GO HOME.', cards: {} } },
    ],
  },
  {
    id: 'home-again', number: 5, title: 'Home Again', practiceFocus: 'Tell the Journey', openingCutscene: 'chapter5-opening',
    // Reuse familiar AAC symbols throughout the chapter. No five-card visual
    // answer set, scene screenshots, or completed-action captions in the bank.
    board: ['squidly', 'sad', 'happy', 'is', 'away', 'and', 'cave', 'gate', 'home', 'current', 'compass', 'anchor', 'help', 'crab'],
    challenges: [
      { id: 'story-character', milestone: 'Who was there?', practice: 'Recall the main character and where the story began.', prompt: 'Who is this story about?', hint: 'Choose the character, then the place where the story began.',
        target: ['squidly', 'home'], cardIds: ['squidly', 'sad', 'happy', 'cave', 'gate', 'home', 'crab'], startScene: 'chapter5-home', successScene: 'chapter5-home', successLine: 'My story began at home.', nextCutscene: 'story-problem' },
      { id: 'story-problem', milestone: 'What happened?', practice: 'Recall the event that started the journey.', prompt: 'What went wrong?', hint: 'What swept Squidly away from the reef?',
        target: ['current', 'away'], cardIds: ['squidly', 'sad', 'away', 'cave', 'home', 'current', 'crab'], startScene: 'chapter5-current', successScene: 'chapter5-current', successLine: 'The current swept me away.', nextCutscene: 'story-feeling' },
      { id: 'story-feeling', milestone: 'How did it feel?', practice: 'Recall how Squidly felt when the journey began.', prompt: 'How did Squidly feel?', hint: 'Alone in unfamiliar water, Squidly missed home.',
        target: ['squidly', 'sad'], cardIds: ['squidly', 'sad', 'happy', 'away', 'home', 'current', 'crab'], startScene: 'chapter5-alone', successScene: 'chapter5-alone', successLine: 'I felt sad. I missed my reef.', nextCutscene: 'story-route' },
      { id: 'story-route', milestone: 'Remember the journey', practice: 'Choose familiar symbols for five key memories and arrange them in story order.', prompt: 'Put the journey in order.', hint: 'Choose five memories in order, from the cave to home.',
        // The slots are the steps of the story, and Speak tells each chosen memory as a sentence.
        steps: ['First', 'Next', 'Then', 'After that', 'Finally'],
        tells: { cave: 'we went into the cave', crab: 'we met Crab', compass: 'we found the compass', gate: 'we opened the gate', home: 'we came home', current: 'the current swept us away', anchor: 'we took the anchor' },
        // Just as true: Crab's own gate opened before the compass was found, and Crab was met again at the last gate.
        otherOrders: [['cave', 'crab', 'gate', 'compass', 'home'], ['cave', 'compass', 'crab', 'gate', 'home']],
        target: ['cave', 'crab', 'compass', 'gate', 'home'], cardIds: ['cave', 'gate', 'home', 'current', 'compass', 'anchor', 'crab'], startScene: 'chapter5-route', successScene: 'chapter5-route', successLine: 'That is the way I travelled!', nextCutscene: 'story-help',
        retry: { cue: 'Think about a place, someone you met, and something you found. Which came earlier?', hint: 'Tell the journey aloud or point as you remember. Then check the order of your cards.', order: 'Look at two neighbouring cards. Which memory came earlier?',
          cards: { current: 'The current came before the cave. Start with the cave.', anchor: 'We said no to the anchor. What did we find inside the shell?' } } },
      { id: 'story-help', milestone: 'Helping a friend', practice: 'Recall what Squidly did to help someone along the way.', prompt: 'What did Squidly do for a friend?', hint: 'Crab helped Squidly in the cave. At the last gate, it was Squidly’s turn to help. Who needed help?',
        target: ['help', 'crab'], cardIds: ['squidly', 'sad', 'happy', 'gate', 'home', 'help', 'crab'], startScene: 'chapter5-friend', successScene: 'chapter5-friend', successLine: 'I helped Crab, and we crossed together.', nextCutscene: 'story-ending' },
      { id: 'story-ending', milestone: 'Tell the ending', practice: 'Describe where Squidly is and how Squidly feels in a short sentence, then retell the journey.', prompt: 'How did the story end?', hint: 'Make a sentence about Squidly: where are they now, and how do they feel?',
        target: ['squidly', 'is', 'home', 'and', 'happy'], cardIds: ['squidly', 'sad', 'happy', 'is', 'and', 'gate', 'home'], startScene: 'chapter5-home', successScene: 'chapter5-home', successLine: 'Squidly is home and happy!', nextCutscene: 'journey-retelling',
        retry: { cue: 'Start with who the story is about. Use IS and AND to join the place and feeling.', hint: 'SQUIDLY IS HOME AND HAPPY.', cards: {} } },
    ],
  },
]

// A message task has seven authored choices: the longest message needs five, leaving
// at least two distractors. chapter.board is the vocabulary, not a visible tray.
// Never reorder by the answer or swap choices in response to an attempt.
// A task with `game` is a mini-game (src/arcade-games.js) and has no message.
export const challenges = chapters.flatMap((chapter, chapterIndex) =>
  chapter.challenges.map((challenge, chapterStep) => ({ ...challenge, chapterIndex, chapterStep, chapterLength: chapter.challenges.length })),
)

// Every card a task can put on screen: its choices and answer, or a mini-game's pictures.
export const taskCards = task => [...(task.cardIds ?? []), ...(task.target ?? []), ...(task.words ?? [])]

export const cutscenes = {
  'chapter5-opening': [
    { speaker: 'Squidly', text: 'Home! I have a story to tell. Will you help me remember it?', scene: 'chapter5-home', animation: 'happy' },
  ],
  'story-problem': [{ speaker: 'Narrator', text: 'Every adventure has a beginning. Now remember the problem.', scene: 'chapter5-current', animation: 'thinking' }],
  'story-feeling': [{ speaker: 'Squidly', text: 'I was all alone. I felt sad because I missed home.', scene: 'chapter5-alone', animation: 'sad' }],
  'story-route': [{ speaker: 'Squidly', text: 'How did I find my way back? Help me remember the places, who I met, and what I found.', scene: 'chapter5-route', animation: 'curious' }],
  'story-help': [{ speaker: 'Squidly', text: 'It was not just about getting home. Someone else needed help too.', scene: 'chapter5-friend', animation: 'thinking' }],
  'story-ending': [{ speaker: 'Squidly', text: 'We opened the gate together. Then what happened?', scene: 'chapter5-home', animation: 'happy' }],
  'journey-retelling': [
    { speaker: 'Narrator', text: 'Squidly lived on a quiet reef.', scene: 'chapter5-home', animation: 'happy' },
    { speaker: 'Narrator', text: 'A strong current swept Squidly away from home.', scene: 'chapter5-current', animation: 'surprised' },
    { speaker: 'Narrator', text: 'Squidly felt sad and missed home.', scene: 'chapter5-alone', animation: 'sad' },
    { speaker: 'Narrator', text: 'Squidly sheltered in a cave, asked Crab for help, and found a compass inside a shell.', scene: 'chapter5-route', animation: 'curious' },
    { speaker: 'Narrator', text: 'At the last gate, Squidly helped Crab. First they opened it, then they crossed together.', scene: 'chapter5-friend', animation: 'proud' },
    { speaker: 'Narrator', text: 'Squidly reached home and felt happy.', scene: 'chapter5-home', animation: 'happy' },
    { speaker: 'Squidly', text: 'Now tell the journey your way. You can speak, use your AAC, or point to the pictures. Take your time.', scene: 'chapter5-home', animation: 'listening' },
  ],
  'marker-found': [
    { speaker: 'Squidly', text: 'The needle points to a round socket on that rock. Let’s try putting it there.', scene: 'chapter3-route-revealed', animation: 'curious' },
  ],
  'chapter4-opening': [
    { speaker: 'Narrator', text: 'The compass led to one last gate. Beyond it lay the home reef.', scene: 'chapter4-arrival', animation: 'curious' },
    { speaker: 'Crab', text: 'I took the short path, but this gate is closed. I feel sad. I want to get home.', scene: 'chapter4-arrival', animation: 'sad' },
  ],
  'crab-understood': [
    { speaker: 'Crab', text: 'Yes. I miss my reef. Thank you for listening.', scene: 'chapter4-understood', animation: 'listening' },
  ],
  'crab-thanks': [
    { speaker: 'Crab', text: 'I am happy! The way home is open. Thank you for helping me.', scene: 'chapter4-crossed', animation: 'happy' },
  ],
  'tide-plan': [
    { speaker: 'Crab', text: 'I can lift this side if you lift the other. We need to open it and swim through. What should happen first?', scene: 'chapter4-ready', animation: 'thinking' },
  ],
  'tide-crossed': [
    { speaker: 'Narrator', text: 'Together, they lifted the gate. A maze of reef lay between them and home, with a fast current running through it.', scene: 'chapter4-crossed', animation: 'proud' },
    { speaker: 'Crab', text: 'I will hold on to you. Find the way through!', scene: 'chapter4-crossed', animation: 'curious' },
  ],
  'chapter4-ending': [
    { speaker: 'Squidly', text: 'There is my reef! I have so much to tell everyone.', scene: 'chapter4-homeward', animation: 'celebrate' },
  ],
  opening: [
    { speaker: 'Narrator', text: 'A powerful current swept Squidly far away from home.', scene: 'opening', animation: 'surprised' },
    { speaker: 'Squidly', text: 'Whoa… where am I?', scene: 'drifting', animation: 'surprised' },
    { speaker: 'Squidly', text: 'I need to find a safe way forward.', scene: 'choice', animation: 'thinking' },
  ],
  'at-cave': [
    { speaker: 'Narrator', text: 'Squidly swam across the seabed and reached the cave.', scene: 'approach', animation: 'listening' },
    { speaker: 'Squidly', text: 'It’s too dark inside. I need something to see.', scene: 'dark', animation: 'thinking' },
  ],
  blocked: [
    { speaker: 'Narrator', text: 'The light revealed a narrow entrance.', scene: 'lit', animation: 'listening' },
    { speaker: 'Squidly', text: 'Oh! A rock is blocking the way.', scene: 'blocked', animation: 'surprised' },
  ],
  'path-clear': [
    { speaker: 'Squidly', text: 'Nothing is in the way now. Where shall I go?', scene: 'clear', animation: 'listening' },
  ],
  'chapter2-opening': [
    { speaker: 'Narrator', text: 'The tunnel opened into a chamber filled with echoes.', scene: 'chapter2-arrival', animation: 'curious' },
    { speaker: 'Squidly', text: 'Oh no, my light went out in the tunnel.', scene: 'chapter2-arrival', animation: 'surprised' },
    { speaker: 'Crab', text: 'Hello! Are you lost? The way on is through this gate, but it is locked.', scene: 'chapter2-arrival', animation: 'listening' },
    { speaker: 'Squidly', text: 'Maybe the crab knows how to help me.', scene: 'chapter2-arrival', animation: 'thinking' },
  ],
  'crab-offers': [
    { speaker: 'Crab', text: 'Of course! Shall we break the lock with this old anchor?', scene: 'chapter2-anchor', animation: 'curious' },
  ],
  'right-tool': [
    { speaker: 'Crab', text: 'You are right. The lock is a puzzle of pipes, and the pipes carry light. I keep a little light here. What would you like?', scene: 'chapter2-light-choice', animation: 'listening' },
  ],
  'at-gate': [
    { speaker: 'Narrator', text: 'Squidly carried the light to the gate and set it in the lock.', scene: 'chapter2-gate', animation: 'proud' },
    { speaker: 'Crab', text: 'The pipes are all twisted! Turn them to lead the light to the keyhole. Be quick, before it goes out!', scene: 'chapter2-gate', animation: 'curious' },
  ],
  'chapter2-ending': [
    { speaker: 'Narrator', text: 'A deep note rolled through the chamber as the stone gate turned.', scene: 'chapter2-gate-open', animation: 'surprised' },
    { speaker: 'Squidly', text: 'The way is open! Thank you, Crab!', scene: 'chapter2-gate-open', animation: 'celebrate' },
  ],
  'chapter3-opening': [
    { speaker: 'Narrator', text: 'Beyond the gate, Squidly found a garden moving with the tide.', scene: 'chapter3-arrival', animation: 'curious' },
    { speaker: 'Squidly', text: 'The song came from that giant shell. Now it is quiet.', scene: 'chapter3-shell', animation: 'curious' },
    { speaker: 'Squidly', text: 'Maybe it can show me which way is home.', scene: 'chapter3-shell', animation: 'thinking' },
  ],
  'shell-awake': [
    { speaker: 'Narrator', text: 'A compass-shaped light traced the seam of the shell.', scene: 'chapter3-shell-awake', animation: 'surprised' },
    { speaker: 'Squidly', text: 'Cards are floating out of the shell! Maybe it will open if we match all the pairs.', scene: 'chapter3-shell-awake', animation: 'curious' },
  ],
  'compass-revealed': [
    { speaker: 'Narrator', text: 'The shell opened. A tiny compass turned inside.', scene: 'chapter3-shell-open', animation: 'curious' },
  ],
  'compass-held': [
    { speaker: 'Squidly', text: 'I found it. Now I need to make it guide me.', scene: 'chapter3-compass-held', animation: 'proud' },
  ],
  'chapter3-ending': [
    { speaker: 'Narrator', text: 'On the stone, the compass lit the route beyond the garden.', scene: 'chapter3-marker-lit', animation: 'surprised' },
    { speaker: 'Squidly', text: 'I’ll take my compass and follow that path!', scene: 'chapter3-marker-lit', animation: 'celebrate' },
  ],
}
