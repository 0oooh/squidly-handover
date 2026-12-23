import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { challenges, chapters } from '../src/chapter-data.js'
import { journeySnapshot, journeyRoutes } from '../src/journey-data.js'
import { createMapMotion } from '../src/journey-map.js'
import { presentedChallenge } from '../src/game.js'
import { journeyArtwork } from '../src/journey-art.js'
import { createJourneyLayout, lessonTrail } from '../src/journey-layout.js'

test('map chapter selection closes the modal before starting the matching opening cinematic', async () => {
  const source = await readFile(new URL('../src/journey-map.js', import.meta.url), 'utf8')
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(source, /pendingDestination = \{ kind: destination.kind, index: destination.index \}\s+close\(\)/)
  assert.match(source, /delete game.dataset.mapOpen[\s\S]*?onChapterStart\?\.\(destination.index\)/)
  assert.match(source, /onLessonStart\?\.\(destination.index\)/)
  assert.match(main, /onChapterStart: startChapterFromMap/)
  assert.match(main, /onLessonStart: startLessonFromMap/)
  assert.match(main, /state = createChapterState\(firstTask\)/)
  assert.match(main, /playChapterCinematic\(`chapter\$\{chapterIndex \+ 1\}`\)/)
})

test('map tracks all five chapters including the playable homecoming', () => {
  for (let done = 0; done <= challenges.length; done++) {
    const index = Math.min(done, challenges.length - 1)
    const map = journeySnapshot(index, done)
    assert.equal(map.current, challenges[index].chapterIndex)
    assert.equal(map.stops.filter(stop => stop.current).length, 1)
    assert.equal(map.stops.reduce((sum, stop) => sum + (stop.completed || 0), 0), done)
    assert.equal(map.stops.at(-1).status, done === challenges.length ? 'complete' : map.current === 4 ? 'current' : 'ahead')
    assert.equal(map.stops.at(-1).number, 5)
    assert.equal(map.finished, done === challenges.length)
    assert.ok(map.travelledRoutes <= journeyRoutes.length)
    chapters.forEach((chapter, i) => assert.equal(map.stops[i].title, chapter.title))
  }
})

test('reopening reflects the current task and restarting clears the entire route', () => {
  assert.equal(journeySnapshot(2, 2).stops[0].detail, challenges[2].prompt)
  assert.deepEqual(journeySnapshot(2, 2).stops[0].milestones.map(step => step.status), ['complete', 'complete', 'current', 'ahead'])
  assert.deepEqual(journeySnapshot(0, 0).stops[0].milestones.map(step => step.title), ['Find shelter', 'Find a light', 'Clear the way', 'Go inside'])
  const chapterTwo = journeySnapshot(4, 4)
  assert.equal(chapterTwo.stops[0].status, 'complete')
  assert.equal(chapterTwo.stops[1].status, 'current')
  assert.equal(chapterTwo.travelledRoutes, 2)
  const reset = journeySnapshot(0, 0)
  assert.deepEqual(reset.stops.map(stop => stop.status), ['current', 'ahead', 'ahead', 'ahead', 'ahead'])
  assert.equal(reset.stops[0].completed, 0)
  assert.equal(reset.travelledRoutes, 0)
  assert.deepEqual(reset.stops[0].milestones.map(step => step.challengeIndex), [0, 1, 2, 3])
  assert.match(reset.stops[0].milestones[0].practice, /find a safe place/)
  assert.equal(reset.stops[0].practiceFocus, 'Look & Choose')
})

test('horizontal chapters start at landmarks and keep every lesson in story order without overlapping', () => {
  const snapshot = journeySnapshot(0, 0)
  const layout = createJourneyLayout(snapshot.stops)
  let previous = 0, lessonCount = 0
  layout.sections.forEach((section, index) => {
    assert.ok(section.landmark.x > previous)
    assert.equal(section.lessons.length, snapshot.stops[index].total)
    previous = section.landmark.x
    section.lessons.forEach(step => {
      assert.ok(step.x - previous >= 150)
      assert.equal(step.challengeIndex, lessonCount++)
      assert.ok(step.practice)
      assert.ok(step.y > section.bounds.top && step.y < section.bounds.top + section.bounds.height)
      previous = step.x
    })
    assert.equal(lessonTrail(section.lessons).length, section.lessons.length - 1)
  })
  assert.equal(lessonCount, challenges.length)
  assert.ok(layout.size.width > previous)
  const artwork = journeyArtwork(layout)
  assert.doesNotMatch(artwork, /undefined/)
  layout.sections.forEach(section => assert.ok(artwork.includes(`translate(${section.landmark.x} ${section.landmark.y})`)))
})

test('illustrated habitats are deterministic, lightweight vectors with valid shared motif references', () => {
  const layout = createJourneyLayout(journeySnapshot(0, 0).stops)
  const before = JSON.stringify(layout)
  const artwork = journeyArtwork(layout)
  assert.equal(journeyArtwork(layout), artwork)
  assert.equal(JSON.stringify(layout), before, 'decoration must not move playable nodes')
  assert.equal((artwork.match(/data-habitat=/g) ?? []).length, 5)
  const ids = [...artwork.matchAll(/\bid="([^"]+)"/g)].map(match => match[1])
  assert.equal(ids.length, new Set(ids).size)
  for (const [, reference] of artwork.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(reference), reference)
  assert.doesNotMatch(artwork, /undefined|NaN|<image|<filter|<foreignObject|data:image/)
  assert.ok(Buffer.byteLength(artwork) < 65000, 'the entire five-chapter panorama stays below 65KB')
})

test('chapter-ending dialogue does not move the map to the queued chapter early', () => {
  const departing = journeySnapshot(8, 8, 'chapter2-ending')
  assert.equal(departing.current, 1)
  assert.equal(departing.stops[1].status, 'complete')
  assert.equal(departing.stops[2].status, 'ahead')
  assert.equal(departing.travelledRoutes, 2)
  assert.equal(journeySnapshot(8, 8, 'chapter3-opening').current, 2)
  assert.equal(presentedChallenge(8, 'chapter2-ending').chapterIndex, departing.current)
  assert.equal(presentedChallenge(8, 'chapter3-opening').chapterIndex, 2)
})

const setup = (reduced = false) => {
  let time = 0, next = 0, focus = 0
  const frames = new Map(), attributes = {}, styles = {}
  const win = { requestAnimationFrame(fn) { frames.set(++next, fn); return next } }
  const dialog = {
    open: false, ownerDocument: { defaultView: win }, style: { setProperty(key, value) { styles[key] = value } },
    showModal() { this.open = true }, close() { this.open = false },
  }
  const media = { matches: reduced, addEventListener(_, callback) { this.change = callback } }
  const trigger = { setAttribute(key, value) { attributes[key] = value }, focus() { focus++ } }
  const motion = createMapMotion(dialog, trigger, media)
  const tick = (count = 1) => {
    for (let i = 0; i < count; i++) {
      time += 1000 / 60
      const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(fn => fn(time))
    }
  }
  return { dialog, motion, frames, attributes, styles, media, tick, focus: () => focus }
}

test('map eases in, keeps the modal during closing and restores trigger focus', () => {
  const t = setup()
  t.motion.setOpen(true); t.tick(5)
  assert.equal(t.dialog.open, true)
  assert.ok(t.styles['--map-reveal'] > 0 && t.styles['--map-reveal'] < 1)
  t.tick(120)
  assert.equal(t.frames.size, 0)
  t.motion.setOpen(false); t.tick(5)
  assert.equal(t.dialog.open, true)
  assert.equal(t.attributes['aria-expanded'], 'false')
  t.tick(120)
  assert.equal(t.dialog.open, false)
  assert.equal(t.focus(), 1)
})

test('rapid close/reopen preserves presentation and does not fire a stale close', () => {
  const t = setup()
  t.motion.setOpen(true); t.tick(5)
  const value = t.styles['--map-reveal']
  t.motion.setOpen(false)
  assert.equal(t.styles['--map-reveal'], value)
  t.tick(3); t.motion.setOpen(true); t.tick(120)
  assert.equal(t.dialog.open, true)
  assert.equal(t.styles['--map-reveal'], 1)
  assert.equal(t.focus(), 0)
})

test('reduced motion immediately settles without a continuing frame loop', () => {
  const t = setup(true)
  t.motion.setOpen(true); t.tick()
  assert.equal(t.styles['--map-reveal'], 1)
  assert.equal(t.frames.size, 0)
  t.motion.setOpen(false); t.tick()
  assert.equal(t.dialog.open, false)
})

test('changing motion preferences while the map is closed never steals focus', () => {
  const t = setup()
  t.media.matches = true; t.media.change(); t.tick(120)
  assert.equal(t.focus(), 0)
  assert.equal(t.frames.size, 0)
})

test('map ships editable vector artwork and is wired to success/reset, not card selection', async () => {
  const file = path => new URL(`../${path}`, import.meta.url)
  assert.ok((await stat(file('src/journey-art.js'))).size < 16000)
  const artwork = journeyArtwork()
  assert.match(artwork, /<svg[^>]*viewBox="0 0 1536 1024"/)
  assert.equal((artwork.match(/data-landmark=/g) || []).length, 5)
  assert.doesNotMatch(artwork, /<image|<filter|<foreignObject|<linearGradient|data:image/)
  const map = await readFile(file('src/journey-map.js'), 'utf8')
  assert.doesNotMatch(map, /journey-world\.webp|camera\.hover|camera\.unhover/)
  const main = await readFile(file('src/main.js'), 'utf8')
  assert.equal((main.match(/completedMessages = state.challengeIndex \+ 1/g) || []).length, 1)
  assert.match(main, /state = createChapterState\(\)\s+completedMessages = 0/)
  assert.match(main, /getProgress: \(\) => \(\{ challengeIndex: state.challengeIndex, completedMessages/)
  assert.match(main, /onOpen: \(\) => \{ speech.cancel\(\); jelly.cancel\(\); finishPoke\(\) \}/)
})

test('the check of a finished step is drawn in the middle of its circle, not written as text', async () => {
  const [path, css] = await Promise.all(['journey-path.js', 'journey-map.css'].map(name => readFile(new URL(`../src/${name}`, import.meta.url), 'utf8')))
  const [, x, y, r, line] = path.match(/class="journey-done"[^>]*><circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"\/><path d="M([\d. ]+)"\/>/)
  const numbers = line.split(' ').map(Number), points = numbers.flatMap((number, index) => index % 2 ? [] : [[number, numbers[index + 1]]])
  const width = Number(css.match(/\.journey-done path \{[^}]*stroke-width: ([\d.]+)/)[1])
  for (const [axis, centre] of [[0, Number(x)], [1, Number(y)]]) {
    const values = points.map(point => point[axis])
    assert.ok(Math.abs((Math.min(...values) + Math.max(...values)) / 2 - centre) <= .3, 'centred')
  }
  for (const [px, py] of points) assert.ok(Math.hypot(px - x, py - y) + width / 2 <= r * .75, 'with room around it')
  assert.match(path, /step\.status === 'complete' \? doneBadge : ''/)
  assert.doesNotMatch(css, /content: '✓'/)
})

test('lessons and original vector terrain share one camera with selectable chapter and step views', async () => {
  const map = await readFile(new URL('../src/journey-map.js', import.meta.url), 'utf8')
  const css = await readFile(new URL('../src/journey-map.css', import.meta.url), 'utf8')
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(map, /class="journey-path"/)
  assert.match(map, /renderJourneyPath\(pathRoot, snapshot/)
  assert.match(map, /camera\.showAll\(\)/)
  assert.match(map, /camera\.focusLesson\(entry.point, entry.chapterIndex\)/)
  assert.match(map, /journeyArtwork\(layout\)/)
  assert.doesNotMatch(map, /class="stage-map"|class="learning-path"/)
  assert.doesNotMatch(map, /squidly-logo\.svg|messages complete|The way home|Squidly’s journey/)
  assert.match(map, /aria-label', 'Journey map'/)
  assert.match(map, /button\.tabIndex = item === entry \? 0 : -1/)
  assert.match(map, /pathRoot\.addEventListener\('keydown'/)
  assert.match(map, /focus\(\{ preventScroll: true \}\)/)
  assert.match(main, /getCharacterImage:.*mascot\.exportSvg\(\)/)
  assert.match(css, /\.journey-map button:focus-visible/)
  assert.match(css, /prefers-reduced-motion: reduce/)
})
