import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { challenges, chapters, cutscenes } from '../src/chapter-data.js'
import { soundFiles } from '../src/audio.js'
import { coverPoint, flowLevel, flowLit, flowOpen, insideEllipse, lockRound, makeMaze, mazeRound, mazeStep, pairsDeal, pairsRound, rideRound, routeTurns, turned } from '../src/minigame-logic.js'

const games = Object.fromEntries(challenges.filter(task => task.game).map(task => [task.game, task]))
const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
// A repeatable stand-in for Math.random.
const seeded = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32

test('four tasks are mini-games, each with instructions, a success line and a way back into the story', () => {
  assert.deepEqual(Object.keys(games), ['cave', 'pipes', 'pairs', 'maze'])
  for (const task of Object.values(games)) {
    for (const field of ['milestone', 'practice', 'prompt', 'hint', 'successLine', 'startScene', 'successScene']) assert.ok(task[field]?.length > 3, `${task.id}: ${field}`)
    assert.ok(cutscenes[task.nextCutscene], `${task.id}: ${task.nextCutscene}`)
    assert.equal(task.target, undefined)
    assert.equal(task.cardIds, undefined)
    // No title card: a game is announced by its prompt, like any other task.
    assert.equal(task.title, undefined)
  }
  // The maze has a second half with instructions of its own.
  for (const field of ['prompt', 'hint']) assert.ok(games.maze.ride[field].length > 3, field)
})

test('every game is one short round, hard enough to lose', () => {
  // A small board with one way to find, long enough to wind across it.
  assert.deepEqual(lockRound.size, [3, 3])
  assert.ok(lockRound.reach >= 5 && lockRound.reach <= 9)
  assert.ok(lockRound.seconds <= 45)
  // Three rows of three with the shell in the middle: eight cards.
  assert.equal(pairsRound.pairs * 2 + 1, 9)
  assert.ok(pairsRound.look >= 800, 'two cards that differ stay long enough to be seen and heard')
  assert.ok(rideRound.slips <= 3)
  assert.ok(mazeRound.seconds <= 60)
  assert.ok(mazeRound.turns[0] >= 8, 'the ride always has a fair number of turns')
  assert.ok(rideRound.window * 2 < 1, 'the press windows of two neighbouring turns never overlap')
})

test('the cave mouth is found where the picture puts it, however the picture is cropped', () => {
  // A 2000 × 500 picture covering a 1000 × 500 box from its centre: 500 pixels are cut from each side.
  assert.deepEqual(coverPoint({ left: 0, top: 0, width: 1000, height: 500 }, [2000, 500], [.5, .5], [1000, 250]), { x: 500, y: 250, scale: 1 })
  // The same picture, enlarged to cover a taller box and placed at its left edge.
  assert.deepEqual(coverPoint({ left: 10, top: 20, width: 1000, height: 1000 }, [2000, 500], [0, .5], [100, 250]), { x: 210, y: 520, scale: 2 })
  const mouth = { x: 100, y: 100, rx: 40, ry: 20 }
  assert.equal(insideEllipse({ x: 135, y: 100 }, mouth), true)
  assert.equal(insideEllipse({ x: 100, y: 125 }, mouth), false)
})

test('a pipe turns clockwise and the light only crosses where two pipes meet', () => {
  assert.deepEqual(turned([true, false, false, false]), [false, true, false, false], 'up becomes right')
  assert.deepEqual(turned([true, true, false, false], 2), [false, false, true, true])
  assert.deepEqual(turned([true, false, true, false], 4), [true, false, true, false])
  // The light comes in from the left of the first pipe.
  const pair = (left, right) => flowLit({ columns: 2, rows: 1, start: 0, tiles: [left, right] })
  assert.deepEqual(pair([false, true, false, true], [false, false, false, true]), [0, 1], 'both open towards each other')
  assert.deepEqual(pair([false, true, false, true], [true, false, false, false]), [0, -1], 'the second pipe looks away')
  assert.deepEqual(pair([true, false, false, true], [false, false, false, true]), [0, -1], 'the first pipe looks away')
  assert.deepEqual(pair([false, true, false, false], [false, false, false, true]), [-1, -1], 'the first pipe is turned away from the light')
  // The lock opens when the light leaves towards the keyhole, on the right of the last pipe.
  const opens = tiles => flowOpen({ columns: 2, rows: 1, start: 0, end: 1, tiles })
  assert.equal(opens([[false, true, false, true], [false, true, false, true]]), true)
  assert.equal(opens([[false, true, false, true], [true, false, false, true]]), false, 'the last pipe looks away from the keyhole')
  assert.equal(opens([[true, false, true, false], [false, true, false, true]]), false, 'the light never reaches the last pipe')
})

test('the lock has one way from the light to the keyhole, starts dark and can always be opened', () => {
  const [columns, rows] = lockRound.size
  for (let seed = 1; seed <= 200; seed++) {
    const level = flowLevel(lockRound, seeded(seed))
    assert.equal(level.tiles.length, columns * rows)
    // Every pipe is straight or bent: it opens two ways.
    for (const tile of level.tiles) assert.ok(tile.length === 4 && tile.filter(Boolean).length === 2)
    assert.equal(level.start % columns, 0, 'the light is on the left edge')
    assert.equal(level.end % columns, columns - 1, 'the keyhole is on the right edge')
    assert.ok(flowLit(level).every(depth => depth < 0), 'the board starts dark')
    assert.equal(flowOpen(level), false)
    const solved = { ...level, tiles: level.tiles.map((tile, index) => turned(tile, 4 - level.turns[index])) }
    const lit = flowLit(solved)
    assert.ok(flowOpen(solved, lit), `seed ${seed} can be opened`)
    const way = lit.flatMap((depth, cell) => depth >= 0 ? [cell] : [])
    assert.ok(way.length >= lockRound.reach, `seed ${seed}: the way is ${way.length} pipes long`)
    // One line of pipes: the light passes each of them once, one after another.
    assert.deepEqual(way.map(cell => lit[cell]).sort((a, b) => a - b), way.map((_, index) => index))
    for (const cell of way) assert.notDeepEqual(level.tiles[cell], solved.tiles[cell], `seed ${seed}: pipe ${cell} starts out of place`)
  }
})

test('a deal holds two of each of four different words, met before the shell is reached', () => {
  const { words } = games.pairs
  assert.equal(new Set(words).size, words.length)
  // The shell is the middle of the board, and the compass is still hidden inside it.
  for (const id of ['shell', 'compass']) assert.ok(!words.includes(id), id)
  const before = new Set(chapters.slice(0, 3).flatMap(chapter => chapter.board))
  words.forEach(id => assert.ok(before.has(id), id))
  assert.ok(chapters.slice(0, 3).every(chapter => words.some(id => chapter.board.includes(id))), 'words from every chapter so far')
  const dealt = new Set()
  for (let seed = 1; seed <= 200; seed++) {
    const cards = pairsDeal(pairsRound, words, seeded(seed))
    assert.equal(cards.length, 8)
    assert.equal(new Set(cards).size, 4)
    for (const id of cards) assert.equal(cards.filter(other => other === id).length, 2)
    dealt.add(cards.join())
  }
  assert.ok(dealt.size > 190, 'Try again deals other cards')
})

test('remembering wins the pairs, guessing seldom does', () => {
  const random = seeded(7), rounds = 2000
  const misses = remembers => {
    const dealt = pairsDeal(pairsRound, games.pairs.words, random), seen = new Set(), left = new Set(dealt.keys())
    const any = list => list[Math.floor(random() * list.length)]
    let missed = 0
    while (left.size) {
      const known = [...left].filter(card => remembers && seen.has(card))
      const sure = known.find(card => known.some(other => other !== card && dealt[other] === dealt[card]))
      const fresh = [...left].filter(card => !known.includes(card))
      const first = sure ?? any(fresh)
      const second = known.find(card => card !== first && dealt[card] === dealt[first]) ?? any(fresh.filter(card => card !== first))
      if (dealt[first] === dealt[second]) { left.delete(first); left.delete(second) } else missed += 1
      seen.add(first).add(second)
    }
    return missed
  }
  const wins = remembers => Array.from({ length: rounds }, () => misses(remembers)).filter(missed => missed < pairsRound.lights).length / rounds
  assert.ok(wins(true) > .98, 'a player who remembers every card')
  assert.ok(wins(false) < .25, 'a player who only guesses')
})

test('a maze has one way between any two cells, and its way through runs from the left edge to the right', () => {
  const [columns, rows] = mazeRound.size, count = columns * rows
  for (let seed = 1; seed <= 60; seed++) {
    const maze = makeMaze(mazeRound, seeded(seed))
    assert.equal(maze.open.length, count)
    // A tree over every cell: one opening fewer than cells, each seen from both sides.
    assert.equal(maze.open.flat().filter(Boolean).length, 2 * (count - 1))
    const seen = new Set([maze.start])
    for (const queue = [maze.start]; queue.length;) {
      const from = queue.shift()
      for (let side = 0; side < 4; side++) {
        const to = mazeStep(maze, from, side)
        if (to < 0) continue
        assert.equal(mazeStep(maze, to, (side + 2) % 4), from, 'an opening is open from both sides')
        if (!seen.has(to)) { seen.add(to); queue.push(to) }
      }
    }
    assert.equal(seen.size, count, 'every cell can be reached')
    assert.equal(maze.start % columns, 0, 'starts on the left edge')
    assert.equal(maze.goal % columns, columns - 1, 'ends on the right edge')
    assert.equal(maze.route[0], maze.start)
    assert.equal(maze.route.at(-1), maze.goal)
    assert.equal(new Set(maze.route).size, maze.route.length, 'the way never crosses itself')
    maze.route.slice(1).forEach((cell, index) => assert.ok([0, 1, 2, 3].some(side => mazeStep(maze, maze.route[index], side) === cell), 'each step goes through an opening'))
    const turns = routeTurns(maze.route).length
    assert.ok(turns >= mazeRound.turns[0] && turns <= mazeRound.turns[1], `seed ${seed}: ${turns} turns`)
  }
})

test('the ride turns where the way through the maze changes direction', () => {
  // On a grid three cells wide: right, right, down, down.
  assert.deepEqual(routeTurns([0, 1, 2, 5, 8]), [2])
  assert.deepEqual(routeTurns([0, 3, 4, 1, 2]), [1, 2, 3])
  assert.deepEqual(routeTurns([0, 1, 2]), [], 'a straight way has no turns')
  // A wall, or the edge of the maze, cannot be stepped through.
  const maze = { columns: 2, open: [[false, true, false, false], [false, false, false, true]] }
  assert.equal(mazeStep(maze, 0, 1), 1)
  assert.equal(mazeStep(maze, 0, 2), -1)
  assert.equal(mazeStep(maze, 1, 3), 0)
})

test('the page hosts the mini-games with no window around them, and the game hands mini-game tasks over', async () => {
  const [html, main, css, shell, play] = await Promise.all(['index.html', 'src/main.js', 'src/minigames.css', 'src/minigames.js', 'src/arcade-games.js'].map(read))
  assert.match(html, /<link rel="stylesheet" href="\.\/src\/minigames\.css" \/>/)
  // The cave search is drawn inside the world; the other games cover the scene.
  assert.match(html, /<div class="world">[\s\S]*<div class="minigame-stage" id="minigame-stage" hidden><\/div>[\s\S]*<div class="minigame" id="minigame" hidden><\/div>/)
  assert.match(main, /stage: document\.querySelector\('#minigame-stage'\), layer: document\.querySelector\('#minigame'\)/)
  assert.match(main, /if \(challenge\.game\) \{ playMinigame\(challenge\); return \}/)
  assert.match(main, /minigames\.start\(challenge, \(\) => completeMinigame\(challenge\)\)/)
  // The instructions stay where a message task shows them, and the AAC board gives its place to the game.
  const body = main.slice(main.indexOf('const playMinigame =')).split('\n}\n')[0]
  assert.match(body, /renderWords\(elements\.challengePrompt, challenge\.prompt\)/)
  assert.match(body, /renderWords\(elements\.challengeHint, challenge\.hint\)/)
  assert.match(css, /#game\[data-phase="game"\] \.aac-console \{ display: none; \}/)
  // A timed game stands still behind anything that covers it. The checklist a
  // finished task brings out would hold the next game still, so it leaves at once.
  assert.match(main, /isPaused: \(\) => 'mapOpen' in elements\.game\.dataset \|\| Boolean\(document\.querySelector\('#game-menu-panel:not\(\[hidden\]\), #chapter-goals:not\(\[hidden\]\):not\(\.is-leaving\)'\)\)/)
  assert.match(main, /chapterGoals\.hide\(Boolean\(challenge\.game\)\)/)
  // Leaving for a cutscene, a cinematic or another task always takes the game down.
  for (const name of ['startCutscene', 'playChapterCinematic', 'startChallenge']) {
    const leaving = main.slice(main.indexOf(`const ${name} =`)).split('\n}\n')[0]
    assert.match(leaving, /minigames\.stop\(\)/, name)
  }
  assert.match(play, /export const games = \{ cave, pipes, pairs, maze \}/)
  // One round that can be lost and tried again, a little gentler each time.
  for (const state of ['playing', 'waiting', 'cleared']) assert.match(shell, new RegExp(`enter\\('${state}'\\)`), state)
  assert.match(shell, /ask\('Try again', build, reason, skip\)/)
  assert.match(shell, /ease: Math\.min\(fails, 2\)/, 'a lost round is replayed gentler, up to twice')
  // No window, title card, stage count, stars or hearts.
  for (const source of [shell, play, css]) assert.doesNotMatch(source, /arcade-window|arcade-bar|arcade-title|stars|hearts|countdown/i)
  assert.match(css, /prefers-reduced-motion: reduce/)
  // DOM and CSS only, like the rest of the game.
  for (const source of [shell, play, css]) assert.doesNotMatch(source, /<canvas|getContext|webgl/i)
})

test('the instructions of a mini-game stand clear of the foot of the screen, and the board clear of them', async () => {
  const css = await read('src/minigames.css')
  // Higher in a taller window, and where the message board would otherwise be.
  assert.match(css, /#game \{ --minigame-foot: clamp\(16px, calc\(15vh - 77px\), 120px\); \}/)
  assert.match(css, /#game\[data-phase="game"\] \.message-hud \{ padding-bottom: var\(--minigame-foot\); \}/)
  // The board keeps the room of the instructions, which grow with the design pixel, and of that foot.
  assert.match(css, /#game \.minigame \{[^}]*padding: 92px 24px calc\(134 \* var\(--px\) \+ var\(--minigame-foot\)\);/)
})

test('cards are turned over two at a time, by a press or from the keyboard, around the shell of the scene', async () => {
  const [css, play] = await Promise.all(['src/minigames.css', 'src/arcade-games.js'].map(read))
  const game = play.slice(play.indexOf('const pairs = {'), play.indexOf('// ── Chapter 4'))
  assert.match(game, /onPress\(button, \(\) => \{\n\s+if \(!live\(\) \|\| busy \|\| button\.classList\.contains\('is-up'\)\) return/)
  // The next card need not wait for the last two to turn back, and every card says its word.
  assert.match(game, /if \(open\.length === 2\) turnBack\(\)/)
  assert.match(game, /speak\(word\(card\)\)/)
  assert.match(game, /'face down'/, 'a card says which side is up to a screen reader')
  // Each pair opens the shell further: the same two halves that lie in the scene.
  assert.match(game, /<i class="shell-half shell-upper"><\/i><i class="shell-half shell-lower"><\/i>/)
  assert.match(game, /shell\.style\.setProperty\('--open', count \/ pairsRound\.pairs\)/)
  assert.match(css, /\.pairs-shell \.shell-upper \{\s*transform:[^;]*var\(--open, 0\)/)
  // A lost round begins again with a look at the cards.
  assert.match(game, /turnAll\(Boolean\(ease\)\)/)
  // Safari shows both sides of a turning card without its own spelling.
  assert.match(css, /-webkit-backface-visibility: hidden; backface-visibility: hidden/)
})

test('a lost ride through the reef can be skipped, and no other round', async () => {
  const [css, shell, play] = await Promise.all(['src/minigames.css', 'src/minigames.js', 'src/arcade-games.js'].map(read))
  assert.match(play, /if \(!left\) fail\('Swept off the current!', \{ skip: true \}\)/)
  assert.equal(play.match(/skip: true/g).length, 1)
  // Skip stands beside Try again and ends the game as a win would.
  assert.match(shell, /<button class="minigame-skip" type="button" hidden>\$\{icons\.skip\}<span>Skip<\/span><\/button>/)
  assert.match(shell, /skipButton\.hidden = !skip/)
  assert.match(shell, /skipButton\?\.addEventListener\('click', \(\) => answer\(clear\)\)/)
  // Space and Enter are Try again's, unless Skip is in focus; the arrow keys move between the two.
  assert.match(shell, /if \(press && control !== skipButton\) \{ event\.preventDefault\(\); answer\(\) \}/)
  assert.match(shell, /\(event\.key === 'ArrowLeft' \? askButton : skipButton\)\.focus\(\)/)
  // The button is laid out as a flex box, so hidden has to be said again.
  assert.match(css, /#game \.minigame-ask button\[hidden\] \{ display: none; \}/)
})

test('every mini-game sound is shipped and played', async () => {
  const source = (await Promise.all(['src/minigames.js', 'src/arcade-games.js'].map(read))).join('\n')
  for (const name of ['tick', 'go', 'found', 'fanfare', 'lose', 'ding', 'flip', 'step', 'bump']) {
    assert.ok(soundFiles[name], name)
    assert.ok((await stat(new URL(`../public/audio/${soundFiles[name]}`, import.meta.url))).size > 500, name)
    assert.match(source, new RegExp(`'${name}'`), name)
  }
})
