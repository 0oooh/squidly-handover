// Rules for the four mini-games. No DOM here, so each rule can be tested on
// its own. Every game is one short round; the numbers that set how hard it is
// sit at the top of its section.

// The four sides of a grid cell, in the order up, right, down, left.
const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]]
const pick = (list, random) => list[Math.floor(random() * list.length)]
const shuffled = (list, random) => {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// ── Find the cave ───────────────────────────────────────────────────────────
// Where a point of a picture lands on screen when the picture covers `box`
// (CSS background-size: cover) and is placed at the fractions [px, py].
export const coverPoint = (box, [naturalWidth, naturalHeight], [px, py], [x, y]) => {
  const scale = Math.max(box.width / naturalWidth, box.height / naturalHeight)
  return {
    x: box.left + (box.width - naturalWidth * scale) * px + x * scale,
    y: box.top + (box.height - naturalHeight * scale) * py + y * scale,
    scale,
  }
}

export const insideEllipse = (point, { x, y, rx, ry }) => ((point.x - x) / rx) ** 2 + ((point.y - y) / ry) ** 2 <= 1

// ── Gate lock ───────────────────────────────────────────────────────────────
// A grid of pipes, each straight or bent. Each tile has four sides; true means
// the pipe opens that way. The light waits at the left edge and the keyhole at
// the right: the pipes are turned until they carry the light from one to the
// other, before the seconds run out. The way through is at least `reach`
// pipes long.
export const lockRound = { size: [3, 3], reach: 6, seconds: 30 }

// A tile after quarter turns clockwise.
export const turned = (tile, quarters = 1) => tile.map((_, side) => tile[(side - quarters % 4 + 4) % 4])

// A lock that can be opened: one way from `start`, a pipe on the left edge, to
// `end`, a pipe on the right edge, and the pipes around it bent or straight as
// chance has it. Then every pipe is turned: those on the way all out of place,
// and the first of them away from the light, so the board starts dark and the
// first pipe to turn is the one beside the light. `turns` records how far each
// tile was turned, so a test can turn them back.
export const flowLevel = ({ size: [columns, rows], reach }, random = Math.random) => {
  const next = (from, side) => {
    const x = from % columns + sides[side][0], y = Math.floor(from / columns) + sides[side][1]
    return x >= 0 && x < columns && y >= 0 && y < rows ? y * columns + x : -1
  }
  for (;;) {
    const start = Math.floor(random() * rows) * columns, end = Math.floor(random() * rows) * columns + columns - 1
    // The way never crosses itself: each step tries the four sides in a new order.
    const way = [start], seen = new Set(way)
    const walk = from => from === end || shuffled([0, 1, 2, 3], random).some(side => {
      const to = next(from, side)
      if (to < 0 || seen.has(to)) return false
      seen.add(to)
      way.push(to)
      if (walk(to)) return true
      way.pop()
      return false
    })
    walk(start)
    if (way.length < reach) continue
    const solved = Array.from({ length: columns * rows }, (_, cell) => {
      const at = way.indexOf(cell)
      if (at < 0) return random() < .5 ? [true, false, true, false] : [true, true, false, false]
      // In from the pipe before, or from the light; out to the pipe after, or to the keyhole.
      const joined = [way[at - 1], way[at + 1]]
      return [0, 1, 2, 3].map(side => (at === 0 && side === 3) || (cell === end && side === 1) || joined.includes(next(cell, side)))
    })
    const turns = solved.map((tile, cell) => pick([0, 1, 2, 3].filter(quarters => {
      const now = turned(tile, quarters)
      return !way.includes(cell) || (now.some((open, side) => open !== tile[side]) && !(cell === start && now[3]))
    }), random))
    return { columns, rows, start, end, turns, tiles: solved.map((tile, cell) => turned(tile, turns[cell])) }
  }
}

// How many pipes the light has travelled to reach each tile, or -1 where it
// has not arrived. It comes in through the left side of `start`, and two tiles
// join only when both open towards each other.
export const flowLit = ({ columns, rows, start, tiles }) => {
  const depth = tiles.map(() => -1)
  if (!tiles[start][3]) return depth
  depth[start] = 0
  for (const queue = [start]; queue.length;) {
    const from = queue.shift()
    sides.forEach(([dx, dy], side) => {
      const x = from % columns + dx, y = Math.floor(from / columns) + dy, to = y * columns + x
      if (x < 0 || x >= columns || y < 0 || y >= rows || depth[to] >= 0) return
      if (!tiles[from][side] || !tiles[to][(side + 2) % 4]) return
      depth[to] = depth[from] + 1
      queue.push(to)
    })
  }
  return depth
}

// The lock opens when the light leaves through the right side of `end`.
export const flowOpen = (level, depth = flowLit(level)) => depth[level.end] >= 0 && level.tiles[level.end][1]

// ── The same card twice ─────────────────────────────────────────────────────
// Cards come one at a time and each says its word. The player answers when a
// card is the same as the one just before it. `same` of the `cards` are; the
// time from one card to the next shrinks from the first of `seconds` to the
// second, and the round is lost on slip number `slips`.
export const nbackRound = { cards: 14, same: 5, seconds: [2, 1.2], slips: 3 }

// The cards of one round, in order: { word, same }. Exactly `same` of them
// repeat the card before; no other card repeats it by chance.
export const nbackTrials = ({ cards, same }, words, random = Math.random) => {
  const repeats = new Set(shuffled(Array.from({ length: cards - 1 }, (_, index) => index + 1), random).slice(0, same))
  const round = []
  for (let index = 0; index < cards; index++) {
    const before = round[index - 1]?.word
    round.push({ word: repeats.has(index) ? before : pick(words.filter(word => word !== before), random), same: repeats.has(index) })
  }
  return round
}

// How long card number `index` of `count` stays the newest, in seconds.
export const nbackPace = ([first, last], index, count) => first + (last - first) * index / (count - 1)

// ── Reef maze, then the ride ────────────────────────────────────────────────
// First a maze to solve against the clock. Then the way that was found turns
// into a current and Squidly rides it: one press at every turn, in time.
// `twist` is how often the maze keeps digging from where it just was (long
// winding passages) instead of branching from an older cell. A maze is kept
// only if its way through has a fair number of turns for the ride.
export const mazeRound = { size: [12, 7], seconds: 45, twist: .8, turns: [12, 24] }
// speed is in cells per second and grows by the share `gain` over the ride;
// window is how many cells early or late a press still counts.
export const rideRound = { speed: 3.2, gain: .4, window: .42, slips: 3 }

// A maze with one way between any two cells. `open[cell]` has the four sides
// of that cell, true where there is no wall. `route` is the way from start
// (on the left edge) to goal (on the right edge), cell by cell.
export const makeMaze = ({ size: [columns, rows], twist, turns: [fewest, most] }, random = Math.random) => {
  for (;;) {
    const open = Array.from({ length: columns * rows }, () => [false, false, false, false])
    const start = Math.floor(random() * rows) * columns
    const parent = new Map([[start, -1]])
    const active = [start]
    while (active.length) {
      const at = random() < twist ? active.length - 1 : Math.floor(random() * active.length)
      const from = active[at]
      const ways = sides.flatMap(([dx, dy], side) => {
        const x = from % columns + dx, y = Math.floor(from / columns) + dy
        return x >= 0 && x < columns && y >= 0 && y < rows && !parent.has(y * columns + x) ? [[y * columns + x, side]] : []
      })
      if (!ways.length) { active.splice(at, 1); continue }
      const [to, side] = pick(ways, random)
      open[from][side] = open[to][(side + 2) % 4] = true
      parent.set(to, from)
      active.push(to)
    }
    const goal = Math.floor(random() * rows) * columns + columns - 1
    const route = []
    for (let cell = goal; cell !== -1; cell = parent.get(cell)) route.unshift(cell)
    const count = routeTurns(route).length
    if (count >= fewest && count <= most) return { columns, rows, open, start, goal, route }
  }
}

// The cell next to `from` on that side, or -1 where a wall or the edge is.
export const mazeStep = ({ columns, open }, from, side) =>
  open[from][side] ? from + sides[side][0] + sides[side][1] * columns : -1

// Where a route turns: how far along it (in cells from its start) each cell
// lies at which it changes direction.
export const routeTurns = route => route.flatMap((cell, index) =>
  index === 0 || index === route.length - 1 || cell - route[index - 1] === route[index + 1] - cell ? [] : [index])
