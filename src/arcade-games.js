import { cards, cardTypes } from './chapter-data.js'
import { coverPoint, flowLevel, flowLit, flowOpen, insideEllipse, lockRound, makeMaze, mazeRound, mazeStep, pairsDeal, pairsRound, rideRound, routeTurns, turned } from './minigame-logic.js'

// The four mini-games. Each has a `round(tools)` that builds one try and
// returns { stop, key }. key(key, repeat) answers whether the key is one of
// the game's own; repeat is true while the key is held down. The frame around
// them (the clock, the lights, Try again and Skip) is in minigames.js.
//
// A round lost before is played a little gentler: tools.ease is 0, 1 or 2.

// A run of right answers climbs a scale, one note each.
const scale = [0, 2, 4, 7, 9, 12, 14, 16]
const climb = streak => 2 ** (scale[Math.min(streak, scale.length - 1)] / 12)

// Plays a one-shot CSS animation again from its start.
const replay = (element, name) => {
  element.classList.remove(name)
  void element.offsetWidth
  element.classList.add(name)
}

// ── Chapter 1: find the cave ────────────────────────────────────────────────
// The water is dark, and Squidly sees only a little way: that patch of sight
// follows the pointer, a finger or the arrow keys. Resting it on the cave
// mouth, or tapping there, finds the cave.
// The cave mouth in public/deep-sea-cave.png (1672 × 941 pixels).
const caveMouth = { size: [1672, 941], centre: [1275, 365], radii: [165, 180] }

const cave = {
  inWorld: true,
  round({ game, stage, clock, sfx, say, focus, live, clear, reducedMotion, update }) {
    const win = game.ownerDocument.defaultView
    const world = game.querySelector('.world'), background = world.querySelector('.background')
    const flashlight = stage.ownerDocument.createElement('div'), glow = stage.ownerDocument.createElement('div')
    flashlight.className = 'flashlight'
    glow.className = 'cave-glow'
    stage.prepend(flashlight, glow)
    stage.tabIndex = 0
    stage.setAttribute('role', 'group')
    stage.setAttribute('aria-label', 'Dark water. Look around with a mouse, a finger or the arrow keys to find a safe place.')
    let light = { x: 0, y: 0 }, dwell = null, found = false
    // Measured on every move: the art is fitted to the window and may still be settling.
    const measure = () => {
      const box = world.getBoundingClientRect()
      const position = win.getComputedStyle(background).backgroundPosition.split(' ').map(value => value.endsWith('%') ? parseFloat(value) / 100 : .5)
      const centre = coverPoint(background.getBoundingClientRect(), caveMouth.size, position, caveMouth.centre)
      return { box, mouth: { x: centre.x - box.left, y: centre.y - box.top, rx: caveMouth.radii[0] * centre.scale, ry: caveMouth.radii[1] * centre.scale } }
    }
    const reveal = () => {
      if (found) return
      found = true
      update?.({ found: true })
      dwell?.()
      stage.classList.add('is-found')
      sfx('found')
      say('You found a cave!')
      // The light is put away before the scene moves in on the cave.
      clock.after(reducedMotion ? 400 : 1300, clear)
    }
    const position = mouth => {
      glow.style.cssText = `left: ${mouth.x}px; top: ${mouth.y}px; width: ${mouth.rx * 2}px; height: ${mouth.ry * 2}px`
      if (update) stage.querySelector('.cave-area').style.cssText = glow.style.cssText
    }
    const resize = () => position(measure().mouth)
    const shine = (x, y) => {
      const { box, mouth } = measure()
      light = { x: Math.max(0, Math.min(box.width, x)), y: Math.max(0, Math.min(box.height, y)) }
      flashlight.style.setProperty('--x', `${light.x}px`)
      flashlight.style.setProperty('--y', `${light.y}px`)
      position(mouth)
      const inside = insideEllipse(light, mouth)
      if (inside && !dwell) dwell = clock.after(450, reveal)
      if (!inside && dwell) { dwell(); dwell = null }
      return inside
    }
    const local = event => {
      const box = world.getBoundingClientRect()
      return [event.clientX - box.left, event.clientY - box.top]
    }
    const onMove = event => { if (!found && live()) shine(...local(event)) }
    const onDown = event => {
      if (found || !live() || event.target.closest('button:not(.cave-target), .message-hud, .hud-header, dialog')) return
      if (shine(...local(event))) reveal()
    }
    game.addEventListener('pointermove', onMove)
    game.addEventListener('pointerdown', onDown)
    if (update) {
      const target = stage.ownerDocument.createElement('button')
      target.className = 'cave-target'
      target.setAttribute('aria-label', 'Find shelter')
      target.addEventListener('click', event => {
        if (!event.detail && live()) reveal()
      })
      const area = stage.ownerDocument.createElement('div')
      area.className = 'cave-area'
      area.append(target)
      stage.append(area)
      win.addEventListener('resize', resize)
      background.addEventListener('transitionend', resize)
      clock.after(650, resize)
    }
    // The light starts beside Squidly, away from the cave.
    const { box } = measure()
    shine(box.width * .3, box.height * .45)
    // A slow search gets a hint: the cave mouth glows softly.
    clock.after(9000, () => { if (!found) stage.classList.add('is-hinting') })
    focus(stage)
    return {
      sync(data) { if (data.found) reveal() },
      stop() {
        win.removeEventListener('resize', resize)
        background.removeEventListener('transitionend', resize)
        game.removeEventListener('pointermove', onMove)
        game.removeEventListener('pointerdown', onDown)
        stage.classList.remove('is-found', 'is-hinting')
        for (const name of ['tabindex', 'role', 'aria-label']) stage.removeAttribute(name)
      },
      // The arrow keys move the light; Space or Enter looks where it is.
      key(key) {
        if (found) return false
        const step = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[key]
        if (step) {
          const { box } = measure()
          shine(light.x + step[0] * box.width * .07, light.y + step[1] * box.height * .09)
        } else if (key === 'Enter' || key === ' ') {
          if (shine(light.x, light.y)) reveal()
        } else return false
        return true
      },
    }
  },
}

// ── Chapter 2: the lock on the gate ─────────────────────────────────────────
// Turn the pipes until they carry the light from where it waits, on the left,
// to the keyhole on the right. The clock starts with the first turn.
const pipePaths = ['M50 50V0', 'M50 50H100', 'M50 50V100', 'M50 50H0'], sideNames = ['up', 'right', 'down', 'left']
// What stands at each end of the way, drawn at the scale of a tile (100 high).
const lockEnds = {
  light: '<svg viewBox="0 0 42 100" aria-hidden="true"><path d="M17 50H42"/><circle cx="17" cy="50" r="13"/></svg>',
  keyhole: '<svg viewBox="0 0 42 100" aria-hidden="true"><path d="M0 50H25"/><circle cx="25" cy="50" r="15"/><path class="pipe-keyhole" d="M25 41.5a4.6 4.6 0 0 1 2.6 8.4l1.9 7.6h-9l1.9-7.6a4.6 4.6 0 0 1 2.6-8.4Z"/></svg>',
}

const pipes = {
  round({ field, clock, meter, sfx, focus, live, clear, fail, ease, onPress, reducedMotion, random, update }) {
    const level = flowLevel(lockRound, random), { columns, rows, tiles } = level
    const row = cell => Math.floor(cell / columns) + 1
    field.innerHTML = `
      <div class="pipes" style="--columns: ${columns}; --rows: ${rows}" role="group" aria-label="The lock on the gate: a board of pipes. The light is on the left of row ${row(level.start)}; the keyhole is on the right of row ${row(level.end)}.">
        <i class="pipe-end is-light" style="grid-area: ${row(level.start)} / 1">${lockEnds.light}</i>${tiles.map((tile, cell) => `
        <button class="pipe-tile" type="button" style="--turns: 0; grid-area: ${row(cell)} / ${cell % columns + 2}">
          <svg viewBox="0 0 100 100" aria-hidden="true">${tile.map((open, side) => open ? `<path d="${pipePaths[side]}"/>` : '').join('')}<circle cx="50" cy="50" r="11"/></svg>
        </button>`).join('')}
        <i class="pipe-end is-keyhole" style="grid-area: ${row(level.end)} / ${columns + 2}">${lockEnds.keyhole}</i>
      </div>`
    const root = field.firstElementChild, buttons = [...root.querySelectorAll('.pipe-tile')], keyhole = root.querySelector('.is-keyhole')
    const initial = [...tiles], made = tiles.map(() => 0)
    let lit = 0, started = 0, solved = false
    const glow = () => {
      const depth = flowLit(level), now = depth.filter(steps => steps >= 0).length
      buttons.forEach((button, cell) => {
        button.classList.toggle('is-lit', depth[cell] >= 0)
        button.style.setProperty('--depth', Math.max(0, depth[cell]))
        const open = sideNames.filter((_, side) => tiles[cell][side]).join(' and ')
        const beside = cell === level.start ? ', beside the light' : cell === level.end ? ', beside the keyhole' : ''
        button.setAttribute('aria-label', `Pipe, row ${row(cell)}, column ${cell % columns + 1}${beside}, open ${open}. ${depth[cell] >= 0 ? 'Lit' : 'Dark'}.`)
      })
      // Each pipe the light gains is a note higher.
      if (now > lit) sfx('ding', climb(now - 1))
      lit = now
      if (!flowOpen(level, depth)) return
      solved = true
      meter.stop()
      keyhole.style.setProperty('--depth', depth[level.end] + 1)
      root.classList.add('is-solved')
      sfx('found')
      clock.after(reducedMotion ? 400 : 1000, clear)
    }
    const start = time => {
      if (started === time) return
      started = time
      meter.time(lockRound.seconds * (1 + .3 * ease), () => fail('The light went out!'), update && started)
    }
    buttons.forEach((button, cell) => onPress(button, () => {
      if (!live() || solved) return
      if (!started) start(Date.now())
      tiles[cell] = turned(tiles[cell])
      made[cell] += 1
      button.style.setProperty('--turns', made[cell])
      update?.({ started, turns: [...made] })
      sfx('flip')
      glow()
    }))
    glow()
    meter.ready()
    // The way starts at the pipe beside the light.
    focus(buttons[level.start])
    return {
      stop() {},
      sync({ turns, started }) {
        if (solved || !turns) return
        start(started)
        turns.forEach((n, i) => {
          tiles[i] = turned(initial[i], n)
          made[i] = n
          buttons[i].style.setProperty('--turns', n)
        })
        glow()
      },
      // The arrow keys walk the board; Space or Enter turns the pipe in focus.
      key(key) {
        const step = { ArrowUp: -columns, ArrowDown: columns, ArrowLeft: -1, ArrowRight: 1 }[key]
        if (!step) return false
        const from = buttons.indexOf(root.ownerDocument.activeElement), to = from + step
        if (from < 0) buttons[level.start].focus()
        else if (to >= 0 && to < buttons.length && (Math.abs(step) > 1 || Math.floor(to / columns) === Math.floor(from / columns))) buttons[to].focus()
        return true
      },
    }
  },
}

// ── Chapter 3: the cards from the shell ─────────────────────────────────────
// Eight cards lie face down around the shell, two of each word. Two are turned
// over at a time, and each says its word: a pair stays open and opens the shell
// a little further, any others turn back and put out a light.
const cardBack = '<svg viewBox="0 0 100 84" aria-hidden="true"><path d="M50 77C35 69 14 53 14 37c0-9 7-13 13-10 0-10 9-14 15-9 3-8 13-8 16 0 6-5 15-1 15 9 6-3 13 1 13 10 0 16-21 32-36 40Z"/><path d="M50 75 28 30M50 75 42 21M50 75l8-54M50 75l22-45M39 78h22"/></svg>'

const pairs = {
  round({ field, clock, meter, sfx, say, speak, burst, focus, live, clear, fail, ease, onPress, challenge, face, hasArt, reducedMotion, random, update }) {
    // A round lost before has a light more, and begins with a look at the cards.
    const dealt = pairsDeal(pairsRound, challenge.words, random), lights = pairsRound.lights + ease
    // Three rows of three, with the shell in the middle.
    const places = dealt.map((_, card) => card < 4 ? card : card + 1).map(cell => ({ column: cell % 3 + 1, row: Math.floor(cell / 3) + 1 }))
    field.innerHTML = `
      <div class="pairs" role="group" aria-label="Eight cards around the shell, two of each word">
        <div class="pairs-shell" aria-hidden="true"><i class="shell-half shell-upper"></i><i class="shell-half shell-lower"></i></div>${dealt.map((id, card) => `
        <button class="pairs-card" type="button" style="--column: ${places[card].column}; --row: ${places[card].row}; --order: ${card}">
          <span class="pairs-turn"><span class="pairs-back">${cardBack}</span><span class="minigame-face${hasArt(id) ? ' has-card-art' : ''}" style="--type-colour: ${cardTypes[cards[id].type].colour}">${face(id)}</span></span>
        </button>`).join('')}
      </div>`
    const root = field.firstElementChild, shell = root.firstElementChild, buttons = [...root.querySelectorAll('.pairs-card')]
    const turning = reducedMotion ? 0 : 260
    // `open` holds the one or two cards still to be matched. While `busy`, no card can be turned over.
    let open = [], found = 0, left = lights, busy = false, callOff = null
    const word = card => cards[dealt[card]].label.toLowerCase()
    const turn = (card, up, note = '') => {
      buttons[card].classList.toggle('is-up', up)
      buttons[card].setAttribute('aria-label', `Card ${card + 1}, ${up ? word(card) + note : 'face down'}`)
    }
    // Two cards that differ turn back by themselves, or as soon as another card is pressed.
    const turnBack = () => {
      callOff()
      for (const card of open) {
        buttons[card].classList.remove('is-miss')
        turn(card, false)
      }
      open = []
    }
    const pair = (matched, silent) => {
      const count = found += 1
      open = []
      busy = found === pairsRound.pairs
      for (const card of matched) turn(card, true, ', a pair')
      // The answer shows once the second card has turned over.
      clock.after(turning, () => {
        for (const card of matched) {
          buttons[card].classList.add('is-pair')
          if (!silent) burst(buttons[card], 50, 50)
        }
        if (!silent) sfx('ding', climb(count - 1))
        shell.style.setProperty('--open', count / pairsRound.pairs)
      })
      if (!busy) return
      clock.after(turning + 450, () => {
        root.classList.add('is-solved')
        sfx('found')
      })
      clock.after(reducedMotion ? 700 : 1700, clear)
    }
    const miss = (missed, silent) => {
      left -= 1
      busy = !left
      clock.after(turning, () => {
        meter.lights(left, lights)
        if (!silent) sfx('bump')
        if (open === missed) for (const card of missed) buttons[card].classList.add('is-miss')
      })
      callOff = clock.after(turning + pairsRound.look, busy ? () => fail('The last light went out!') : turnBack)
    }
    const flips = []
    const choose = (card, remote = false, silent = false) => {
      if (open.length === 2) turnBack()
      flips.push(card)
      if (!remote) update?.({ flips: [...flips] })
      open.push(card)
      turn(card, true)
      if (!silent) {
        sfx('flip')
        speak(word(card))
        say(word(card))
      }
      if (open.length < 2) return
      if (dealt[open[0]] === dealt[card]) pair(open, silent)
      else miss(open, silent)
    }
    buttons.forEach((button, card) => onPress(button, () => {
      if (!live() || busy || button.classList.contains('is-up')) return
      choose(card)
    }))
    const turnAll = up => buttons.forEach((_, card) => turn(card, up))
    turnAll(Boolean(ease))
    let stopPreview
    if (ease) {
      busy = true
      stopPreview = clock.after(1200 + 800 * ease, () => {
        stopPreview = null
        busy = false
        turnAll(false)
        sfx('flip')
      })
    }
    meter.lights(left, lights)
    focus(buttons[0])
    return {
      stop() {},
      sync({ flips: history }) {
        if (!history?.length) return
        if (stopPreview) { stopPreview(); stopPreview = null; busy = false; turnAll(false) }
        // Restore earlier turns without playing all their voices at once.
        for (let i = flips.length; i < history.length && !busy; i++) {
          choose(history[i], true, i < history.length - 1)
        }
      },
      // The arrow keys walk from card to card, over the shell; Space or Enter turns the card in focus.
      key(key) {
        const step = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[key]
        if (!step) return false
        const from = places[buttons.indexOf(root.ownerDocument.activeElement)]
        const beyond = far => places.findIndex(({ column, row }) => column === from.column + step[0] * far && row === from.row + step[1] * far)
        if (!from) buttons[0].focus()
        else buttons[beyond(1) < 0 ? beyond(2) : beyond(1)]?.focus()
        return true
      },
    }
  },
}

// Integrate the increasing speed from the shared start time. Missing a
// frame, or joining midway, must not move the next turn farther away.
export const ridePosition = (last, speed, seconds) =>
  Math.min(last, last * Math.expm1(rideRound.gain * speed * seconds / last) / rideRound.gain)

// ── Chapter 4: the reef maze, then the ride ─────────────────────────────────
// A maze to solve against the clock: drag, tap or use the arrow keys to draw
// the way from Squidly to the warm light. The way that was found then turns
// into a current, and Squidly rides it: one press at every turn, in time.
const maze = {
  round({ field, clock, meter, sfx, say, shake, burst, live, clear, fail, ease, bank, characterImage, copy, challenge, reducedMotion, shared, update, random }) {
    const level = bank.maze ??= makeMaze(mazeRound, random)
    const { columns, rows, open, start, goal } = level
    const centre = cell => [cell % columns + .5, Math.floor(cell / columns) + .5]
    // Every cell draws its top and left wall; the board's own edge closes the rest, but for the way out.
    const walls = open.map((sides, cell) => {
      const x = cell % columns, y = Math.floor(cell / columns)
      return `${sides[0] ? '' : `M${x} ${y}h1`}${sides[3] ? '' : `M${x} ${y}v1`}${x === columns - 1 && cell !== goal ? `M${columns} ${y}v1` : ''}`
    }).join('') + `M0 ${rows}h${columns}`
    field.innerHTML = `
      <div class="maze" style="--columns: ${columns}; --rows: ${rows}; --goal-x: ${centre(goal)[0]}; --goal-y: ${centre(goal)[1]}" role="group" aria-label="A maze of reef. Squidly is on the left; the way out is the warm light on the right.">
        <i class="maze-goal"></i>
        <svg viewBox="0 0 ${columns} ${rows}" aria-hidden="true">
          <polyline class="maze-trail" points=""/>
          <path class="maze-walls is-shade" d="${walls}"/>
          <path class="maze-walls" d="${walls}"/>
          <g class="maze-turns"></g>
        </svg>
        <span class="maze-squidly"><img src="${characterImage()}" alt="" draggable="false" /></span>
        <b class="maze-count" aria-hidden="true"></b>
      </div>`
    const root = field.firstElementChild, layer = field.closest('.minigame')
    const trail = root.querySelector('.maze-trail'), marks = root.querySelector('.maze-turns')
    const squidly = root.querySelector('.maze-squidly'), counter = root.querySelector('.maze-count')
    const place = (x, y) => { squidly.style.setProperty('--x', x); squidly.style.setProperty('--y', y) }
    const draw = route => trail.setAttribute('points', route.map(cell => centre(cell).join(',')).join(' '))
    let over = false, tap = null, stopFrame = null, sync

    // Part one: find the way. The clock starts with the first move.
    const solve = () => {
      const route = [start]
      const directions = shared && ['Up', 'Right', 'Down', 'Left'].map((name, side) => {
        const area = field.ownerDocument.createElement('div')
        const button = field.ownerDocument.createElement('button')
        area.className = 'maze-area'
        button.setAttribute('aria-label', name)
        button.addEventListener('click', event => {
          if (event.detail || over || !live() || bank.route) return
          const to = mazeStep(level, route.at(-1), side)
          if (to >= 0) step(to)
        })
        area.append(button)
        root.append(area)
        return area
      })
      const positionButtons = () => directions?.forEach((area, side) => {
        const to = mazeStep(level, route.at(-1), side)
        area.hidden = to < 0
        if (to >= 0) area.style.cssText = `left:${to % columns / columns * 100}%;top:${Math.floor(to / columns) / rows * 100}%`
      })
      positionButtons()
      let started = 0, dragging = false, stepped = 0
      const startTimer = time => {
        if (started === time) return
        started = time
        meter.time(mazeRound.seconds * (1 + .3 * ease), () => fail('The tide came in!'), shared && started)
      }
      sync = data => {
        if (!data.route || over) return
        route.splice(0, route.length, ...data.route)
        draw(route)
        positionButtons()
        place(...centre(route.at(-1)))
        if (data.rideAt) {
          bank.route = route
          ride()
        } else startTimer(data.started)
      }
      const step = to => {
        if (!started) startTimer(Date.now())
        if (to === route.at(-2)) route.pop()
        else route.push(to)
        draw(route)
        positionButtons()
        place(...centre(to))
        // A fast drag crosses many cells; it does not need a sound for each.
        const now = Date.now()
        if (now - stepped > 60) { stepped = now; sfx('step') }
        if (to !== goal) { update?.({ started, route: [...route] }); return }
        over = true
        meter.stop()
        bank.route = route
        root.classList.add('is-found')
        sfx('found')
        say('You found the way!')
        if (shared) {
          update({ route: [...route], rideAt: Date.now() + 1500, driver: shared.role, marks: [], left: rideRound.slips })
          over = false
          ride()
        } else clock.after(reducedMotion ? 300 : 900, () => { over = false; ride() })
      }
      // Runs straight to a cell in the same row or column, if no wall is in between.
      const reach = target => {
        const head = route.at(-1), [hx, hy] = centre(head), [tx, ty] = centre(target)
        if (head === target || (hx !== tx && hy !== ty)) return
        const side = ty < hy ? 0 : tx > hx ? 1 : ty > hy ? 2 : 3, steps = []
        for (let cell = head; cell !== target;) {
          cell = mazeStep(level, cell, side)
          if (cell < 0) return
          steps.push(cell)
        }
        for (const cell of steps) if (!over) step(cell)
      }
      const cellAt = event => {
        const box = root.getBoundingClientRect()
        const x = Math.floor((event.clientX - box.left) / box.width * columns), y = Math.floor((event.clientY - box.top) / box.height * rows)
        return Math.max(0, Math.min(rows - 1, y)) * columns + Math.max(0, Math.min(columns - 1, x))
      }
      root.addEventListener('pointerdown', event => {
        if (!live() || over || bank.route) return
        dragging = true
        root.setPointerCapture(event.pointerId)
        reach(cellAt(event))
      })
      root.addEventListener('pointermove', event => {
        if (!dragging || !live() || over || bank.route) return
        for (const point of event.getCoalescedEvents?.() ?? [event]) reach(cellAt(point))
      })
      for (const name of ['pointerup', 'pointercancel']) root.addEventListener(name, () => { dragging = false })
      draw(route)
      place(...centre(start))
      meter.ready()
      return key => {
        const side = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(key)
        if (side < 0) return false
        if (!live() || over) return true
        const to = mazeStep(level, route.at(-1), side)
        if (to >= 0) step(to)
        else { sfx('bump'); replay(squidly, 'is-bumping') }
        return true
      }
    }

    // Part two: ride the way that was found.
    const ride = () => {
      const way = bank.route, turns = routeTurns(way), last = way.length - 1
      const speed = rideRound.speed * (1 - .12 * ease), reach = rideRound.window * (1 + .2 * ease)
      // 0 while a turn is still to come, then 1 if it was hit or 2 if it was missed.
      const done = turns.map(() => 0)
      // `charged` is where the last turn to cost a light is: a mistake costs one light, never two.
      let along = 0, moving = false, left = rideRound.slips, streak = 0, charged = -Infinity
      copy(challenge.ride.prompt, challenge.ride.hint)
      say(`${challenge.ride.prompt} ${challenge.ride.hint}`)
      root.classList.remove('is-found')
      root.classList.add('is-riding')
      draw(way)
      marks.innerHTML = turns.map(turn => `<circle cx="${centre(way[turn])[0]}" cy="${centre(way[turn])[1]}" r=".17"/>`).join('')
      place(...centre(start))
      meter.away()
      meter.lights(left, rideRound.slips)
      const driving = !shared || shared.role === shared.data.driver
      root.querySelectorAll('.maze-area').forEach(area => area.remove())
      if (shared && driving) {
        const target = field.ownerDocument.createElement('button')
        target.className = 'ride-target'
        target.setAttribute('aria-label', 'Ride the current')
        target.addEventListener('click', event => { if (!event.detail) tap?.() })
        root.append(target)
      }
      const report = () => update?.({ marks: [...done], left })
      const checkLights = () => {
        if (!left) fail('Swept off the current!', { skip: true })
      }
      sync = data => {
        if (!data.rideAt || over) return
        data.marks.forEach((mark, index) => {
          if (!mark || done[index] || !marks.children[index]) return
          done[index] = mark
          marks.children[index].classList.add(mark === 1 ? 'is-hit' : 'is-missed')
          if (mark === 1) sfx('ding', climb(streak++))
        })
        if (data.left < left) { streak = 0; sfx('bump'); shake() }
        left = data.left
        meter.lights(left, rideRound.slips)
        checkLights()
      }
      const slip = () => {
        if (over) return
        left -= 1
        report()
        streak = 0
        meter.lights(left, rideRound.slips)
        sfx('bump')
        shake()
        replay(squidly, 'is-bumping')
        // The ride asks for quick, well-timed presses: whoever cannot make them may go on without it.
        checkLights()
      }
      const miss = turn => {
        done[turn] = 2
        charged = turns[turn]
        marks.children[turn].classList.add('is-missed')
        slip()
      }
      tap = () => {
        if (!driving || !live() || over || !moving) return
        // The turn Squidly is at, if it is still to come and close enough.
        const turn = turns.findIndex((at, index) => !done[index] && Math.abs(at - along) <= reach)
        if (turn < 0) {
          // A press beside the turn that was just lost is that same mistake.
          if (Math.abs(along - charged) <= reach * 2) return
          // Too early spends the turn it was meant for; a press nowhere near a turn is a slip of its own.
          const early = turns.findIndex((at, index) => !done[index] && at > along && at - along <= reach * 2)
          if (early < 0) slip()
          else miss(early)
          return
        }
        done[turn] = 1
        report()
        streak += 1
        marks.children[turn].classList.add('is-hit')
        sfx('ding', climb(streak - 1))
        const [x, y] = centre(way[turns[turn]])
        burst(root, x / columns * 100, y / rows * 100)
        replay(squidly, 'is-kicking')
      }
      const frame = elapsed => {
        // The current runs faster and faster towards home.
        along = shared ? ridePosition(last, speed, elapsed)
          : Math.min(last, along + speed * (1 + rideRound.gain * along / last) * elapsed)
        const cell = Math.min(last - 1, Math.floor(along)), part = along - cell
        const [ax, ay] = centre(way[cell]), [bx, by] = centre(way[cell + 1])
        place(ax + (bx - ax) * part, ay + (by - ay) * part)
        if (driving) turns.forEach((at, index) => { if (!over && !done[index] && along - at > reach) miss(index) })
        if (along < last || over) return
        if (!driving && done.includes(0)) {
          // Offer a retry if the other player left during the ride.
          if (elapsed > last / speed + 3) { left = 0; checkLights() }
          return
        }
        over = true
        stopFrame()
        root.classList.add('is-home')
        sfx('fanfare')
        clock.after(reducedMotion ? 300 : 800, clear)
      }
      // Three, two, one, at the pace of the current.
      const count = number => {
        if (over) return
        counter.textContent = number || ''
        sfx(number ? 'tick' : 'go')
        if (number) { clock.after(2000 / speed, () => count(number - 1)); return }
        moving = true
        stopFrame = clock.every(frame)
      }
      if (shared) {
        const beat = 2000 / speed
        const go = shared.data.rideAt + 3 * beat
        let previous
        stopFrame = clock.every(() => {
          const now = Date.now()
          if (now < shared.data.rideAt) return
          const number = Math.max(0, Math.ceil((go - now) / beat))
          if (number !== previous) {
            counter.textContent = number || ''
            sfx(number ? 'tick' : 'go')
            previous = number
          }
          if (number) return
          moving = true
          frame((now - go) / 1000)
        })
        sync(shared.data)
      } else clock.after(reducedMotion ? 200 : 600, () => count(3))
    }

    const onDown = event => { if (event.button === 0) tap?.() }
    layer.addEventListener('pointerdown', onDown)
    const steer = bank.route ? (ride(), null) : solve()
    return {
      sync(data) { sync?.(data) },
      stop() { over = true; stopFrame?.(); layer.removeEventListener('pointerdown', onDown) },
      // The arrow keys draw the way; Space or Enter turns on the ride.
      key(key, repeat) {
        if (tap) {
          if (key !== ' ' && key !== 'Enter') return false
          if (!repeat) tap()
          return true
        }
        return steer(key)
      },
    }
  },
}

export const games = { cave, pipes, pairs, maze }
