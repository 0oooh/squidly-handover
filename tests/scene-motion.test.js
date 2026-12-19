import test from 'node:test'
import assert from 'node:assert/strict'
import { createSceneMotion } from '../src/scene-motion.js'

const setup = (reduced = false) => {
  const calls = []
  let live = null
  const scenes = Object.fromEntries(['ready','opening','drifting','choice','transition-dive'].map((name,i)=>[name, {left:`${i*100}px`,top:'300px',transform:`matrix(1,0,0,1,${i},0)`,opacity:'1'}]))
  const game = { dataset: {phase:'cutscene',scene:'ready'}, ownerDocument: {defaultView: {getComputedStyle: () => live ?? scenes[game.dataset.scene]}} }
  const element = { animate: (frames, options) => {
    const animation = { frames, options, cancel: () => { live = null; calls.push('cancel') } }
    calls.push(animation); live = frames[0]; return animation
  } }
  return { game, calls, move: createSceneMotion(game, element, reduced), pose: value => { live = value } }
}

test('an interrupted opening starts the next swim at the currently displayed frame', () => {
  const ui = setup()
  ui.move('opening')
  const halfway = { left:'137px', top:'280px', transform:'matrix(.9,0,0,.9,10,20)', opacity:'.9' }
  ui.pose(halfway)
  ui.move('drifting')
  assert.equal(ui.calls[1], 'cancel')
  assert.deepEqual(ui.calls[2].frames[0], halfway)
  assert.equal(ui.calls[2].frames[1].left, '200px')
  assert.equal(ui.calls[2].options.duration, 1500)
})

test('repeated card renders do not restart travel, and rapid Skip continues from live position', () => {
  const ui = setup(); ui.move('opening')
  assert.equal(ui.move('opening'), false)
  assert.equal(ui.calls.length, 1)
  ui.move('drifting')
  const halfway = {left:'163px',top:'300px',transform:'matrix(1,0,0,1,0,0)',opacity:'1'}
  ui.pose(halfway); ui.move('choice')
  assert.deepEqual(ui.calls.at(-1).frames[0], halfway)
})

test('reduced motion does not tween; cinematic camera shots retain their own animation', () => {
  const ui = setup(true); ui.move('opening')
  assert.equal(ui.calls.length, 0)
  const normal = setup(); normal.move('opening')
  normal.game.dataset.phase = 'cinematic'; normal.move('transition-dive')
  assert.deepEqual(normal.calls.slice(1), ['cancel'])
})

test('explicit Restart replays the entrance even on the first opening beat', () => {
  const ui = setup(); ui.move('opening')
  assert.equal(ui.move('opening', true), true)
  assert.equal(ui.calls.at(-1).frames[0].left, '-14%')
})

test('click swimming retargets the displayed frame and releases inline position for authored scenes', () => {
  const style = { removeProperty(key) { delete this[key] } }
  const animations = []
  let displayed = null
  const game = { dataset: { scene: 'choice', phase: 'play' }, ownerDocument: { defaultView: {
    getComputedStyle: () => displayed ?? { left: style.left ?? '260px', top: style.top ?? '300px', transform: 'none', opacity: '1' },
  } } }
  const element = { style, animate(frames, options) {
    const animation = { frames, options, cancel() { displayed = null } }
    animations.push(animation)
    return animation
  } }
  const move = createSceneMotion(game, element)
  move.swim(450, 240)
  assert.equal(style.left, '450px')
  displayed = { left: '350px', top: '270px', transform: 'none', opacity: '1' }
  move.swim(200, 250)
  assert.equal(animations.at(-1).frames[0].left, '350px')
  assert.equal(move('choice'), false, 'card rendering preserves the swim')
  move('approach')
  assert.equal(style.left, undefined)
  assert.equal(style.top, undefined)
  assert.equal(animations.at(-1).frames[0].left, '200px')
})
