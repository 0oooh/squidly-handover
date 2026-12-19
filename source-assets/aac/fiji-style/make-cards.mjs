// Fijian-style AAC symbols as standalone SVG: flat colour with thick dark
// outlines on a transparent background, no word (the game writes the label).
// People and places are reusable parts.
//   node make-cards.mjs            writes one <word>.svg per symbol next to this file
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const SIZE = 500, INK = '#1d1d1f'
// Measured once in a browser (getBBox plus half the outline); update after moving parts.
const BOXES = { happy: [134, 138, 558, 603], family: [80, 171, 576, 545], village: [3, 222, 656, 541], running: [-295, -159, 196, 624], dance: [-278, -160, 282, 662] }

// Every symbol is a square, so they all sit at the same scale on the board.
// `box` is the art's extent [left, top, right, bottom], outlines included.
export const symbol = (box, art) => {
  const [left, top, right, bottom] = box, margin = 12
  const side = Math.max(right - left, bottom - top) + margin * 2
  const x = (left + right - side) / 2, y = (top + bottom - side) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${+x.toFixed(1)} ${+y.toFixed(1)} ${+side.toFixed(1)} ${+side.toFixed(1)}" width="${SIZE}" height="${SIZE}">
  <g stroke="${INK}" stroke-linejoin="round" stroke-linecap="round">${art}</g>
</svg>
`
}

// ---- People. Busts are scaled into place; whole figures are posed by joints.
const flowerPrint = (id, petal, centre, leaf) => `
  <g id="${id}-flower" stroke="none">
    ${[0, 72, 144, 216, 288].map(angle => `<ellipse cx="0" cy="-10" rx="7.5" ry="10.5" fill="${petal}" transform="rotate(${angle})"/>`).join('')}
    <circle r="4.5" fill="${centre}"/>
    <path d="M0 0 L9 -13" stroke="${centre}" stroke-width="2.5" fill="none"/><circle cx="9" cy="-13" r="2.6" fill="#f2b33d"/>
  </g>
  <g id="${id}-leaf" fill="${leaf}" stroke="none"><path d="M0 0 C6 -10 18 -16 30 -14 C22 -6 12 0 0 0 Z"/><path d="M0 0 C-4 -12 -2 -24 6 -32 C8 -20 6 -8 0 0 Z"/></g>`
const printSpots = [[-120, 168], [-52, 214], [-26, 150], [50, 196], [106, 152], [156, 206], [-150, 222], [8, 258], [92, 262], [-96, 268]]
const leafSpots = [[-92, 186], [20, 166], [110, 214], [-156, 196], [64, 236], [-40, 250]]

// A head in its own units: centre (0, 0), face about 172 wide. `turn` (-1 … 1)
// slides the face toward where the body is heading and hides the far ear; `k`
// thickens every line by the same factor as the body it sits on.
const head = ({ skin, hair = 'curly', flower = false, smile = 'open', turn = 0, k = 1 }) => {
  const w = n => +(n * k).toFixed(2)
  const hairBumps = hair === 'long'
    ? [[-100, -26, 36], [-92, -70, 38], [-56, -104, 40], [0, -116, 42], [56, -104, 40], [92, -70, 38], [100, -26, 36], [-104, 22, 30], [104, 22, 30]]
    : [[-98, -38, 34], [-78, -82, 36], [-38, -110, 38], [8, -120, 39], [52, -106, 37], [88, -76, 35], [100, -34, 32]]
  const eyes = smile === 'grin'
    ? `<path d="M-52 4 C-45 -10 -29 -10 -22 4" stroke-width="${w(7)}" fill="none"/><path d="M22 4 C29 -10 45 -10 52 4" stroke-width="${w(7)}" fill="none"/>`
    : `<ellipse cx="-36" cy="-2" rx="9" ry="12" fill="${INK}" stroke="none"/><ellipse cx="36" cy="-2" rx="9" ry="12" fill="${INK}" stroke="none"/>
       <circle cx="-32" cy="-7" r="3.2" fill="#fff" stroke="none"/><circle cx="40" cy="-7" r="3.2" fill="#fff" stroke="none"/>`
  const mouth = smile === 'closed'
    ? `<path d="M-30 52 C-14 70 14 70 30 52" stroke-width="${w(6)}" fill="none"/>`
    : `<path d="M-42 46 C-30 84 30 84 42 46 Z" fill="#3a1610" stroke-width="${w(6)}"/>
       <path d="M-34 49 L34 49 C32 58 24 61 0 61 C-24 61 -32 58 -34 49 Z" fill="#fff" stroke="none"/>
       <path d="M-20 72 C-12 62 12 62 20 72 C10 80 -10 80 -20 72 Z" fill="#e8737f" stroke="none"/>`
  const shift = turn * 16
  const ears = turn > 0 ? [-94 + shift * .5] : turn < 0 ? [94 + shift * .5] : [-94, 94]
  return `
    <g fill="${INK}">${hairBumps.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join('')}<ellipse cx="1" cy="-54" rx="98" ry="72"/></g>
    ${ears.map(cx => `<ellipse cx="${cx}" cy="18" rx="20" ry="25" fill="${skin}"/>`).join('')}
    <path d="M-86 -14 C-86 -74 -42 -90 0 -90 C44 -90 86 -74 86 -14 C86 66 48 104 0 104 C-48 104 -86 66 -86 -14 Z" fill="${skin}"/>
    <path d="M-82 -30 C-72 -64 -56 -52 -44 -68 C-32 -48 -16 -70 0 -64 C16 -72 32 -48 44 -68 C58 -52 74 -64 82 -30 C74 -78 40 -94 0 -94 C-40 -94 -74 -78 -82 -30 Z" fill="${INK}"/>
    ${flower ? `<g transform="translate(96 -40) rotate(-18)" stroke-width="${w(5)}">
      ${[0, 72, 144, 216, 288].map(angle => `<path d="M0 0 C-14 -14 -12 -38 0 -40 C12 -38 14 -14 0 0 Z" fill="#e84a5f" transform="rotate(${angle})"/>`).join('')}
      <circle r="6" fill="#f6c443"/></g>` : ''}
    <g transform="translate(${shift} 0)">
      <g fill="none">
        <path d="M-54 -24 C-44 -34 -30 -34 -20 -26" stroke-width="${w(5)}"/><path d="M20 -26 C30 -34 44 -34 54 -24" stroke-width="${w(5)}"/>
        ${eyes}
        <path d="M-7 18 C-10 30 -4 36 4 33" stroke-width="${w(5)}"/>
      </g>
      ${mouth}
    </g>`
}

export const person = ({ id, x, y, s = 1, skin, outfit, print, hair = 'curly', flower = false, smile = 'open', neckline = 'v' }) => {
  const shirt = 'M-182 300 C-180 181 -125 143 -48 135 L48 135 C125 143 180 181 182 300 Z'
  const collar = neckline === 'v' ? `<path d="M-48 124 L0 170 L48 124" fill="none"/>` : `<path d="M-46 128 C-24 150 24 150 46 128" fill="none"/>`
  return `
  <g transform="translate(${x} ${y}) scale(${s})" stroke-width="6">
    <defs>${flowerPrint(id, ...print)}<clipPath id="${id}-shirt"><path d="${shirt}"/></clipPath></defs>
    <path d="${shirt}" fill="${outfit}"/>
    <g clip-path="url(#${id}-shirt)">
      ${leafSpots.map(([px, py]) => `<use href="#${id}-leaf" x="${px}" y="${py}"/>`).join('')}
      ${printSpots.map(([px, py]) => `<use href="#${id}-flower" x="${px}" y="${py}"/>`).join('')}
    </g>
    <path d="${shirt}" fill="none"/>
    <path d="M-34 96 L-34 132 C-20 148 20 148 34 132 L34 96 Z" fill="${skin}"/>
    ${collar}
    ${head({ skin, hair, flower, smile })}
  </g>`
}

// ---- Whole bodies, posed by their joints, in head units (y down).
const add = (a, b) => [a[0] + b[0], a[1] + b[1]]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]]
const mul = (a, k) => [a[0] * k, a[1] * k]
const lerp = (a, b, t) => add(a, mul(sub(b, a), t))
const unit = a => mul(a, 1 / (Math.hypot(...a) || 1))
const perp = ([x, y]) => [-y, x]
const turnBy = ([x, y], deg) => { const r = deg * Math.PI / 180; return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)] }
const pt = ([x, y]) => `${+x.toFixed(1)} ${+y.toFixed(1)}`
const shade = (hex, k) => `#${[1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`

const printLattice = (id, [cx, cy], [rx, ry]) => {
  const spots = []
  for (let row = -6; row <= 6; row++) for (let col = -5; col <= 5; col++) {
    const x = cx + col * 60 + (row % 2 ? 30 : 0), y = cy + row * 52
    if (Math.abs(x - cx) <= rx && Math.abs(y - cy) <= ry) spots.push([x, y])
  }
  return spots.map(([x, y]) => `<use href="#${id}-leaf" x="${x + 24}" y="${y + 28}"/>`).join('') + spots.map(([x, y]) => `<use href="#${id}-flower" x="${x}" y="${y}"/>`).join('')
}

// A limb: a round-ended stroke in its colour over a wider dark one, so it bends
// at the joints without seams.
const tube = (points, width, fill, k) => {
  const d = `M${points.map(pt).join(' L')}`
  return `<path d="${d}" fill="none" stroke-width="${+(width + 12 * k).toFixed(2)}"/><path d="${d}" fill="none" stroke="${fill}" stroke-width="${width}"/>`
}
// A round-ended bar from one point to another, as a fillable outline.
const capsule = (from, to, r) => {
  const n = mul(perp(unit(sub(to, from))), r)
  return `M${pt(add(from, n))} L${pt(add(to, n))} A${r} ${r} 0 0 0 ${pt(sub(to, n))} L${pt(sub(from, n))} A${r} ${r} 0 0 0 ${pt(add(from, n))} Z`
}
const arm = (id, [shoulder, elbow, hand], skin, sleeve, printed, k) => {
  const cuff = capsule(shoulder, lerp(shoulder, elbow, .42), 30)
  return `
    ${tube([shoulder, elbow, hand], 40, skin, k)}<circle cx="${+hand[0].toFixed(1)}" cy="${+hand[1].toFixed(1)}" r="24" fill="${skin}"/>
    <clipPath id="${id}"><path d="${cuff}"/></clipPath><path d="${cuff}" fill="${sleeve}"/>
    ${printed ? `<g clip-path="url(#${id})">${printLattice(printed, lerp(shoulder, elbow, .2), [60, 60])}</g>` : ''}<path d="${cuff}" fill="none"/>`
}
// Bare feet carry on from the leg; shoes are their own rounded shape.
const leg = ([hip, knee, ankle, toe], skin, shorts, shoe, k) => `
    ${shoe ? tube([hip, knee, ankle], 50, skin, k) + tube([ankle, toe], 50, shoe, k) : tube([hip, knee, ankle, toe], 48, skin, k)}
    ${shorts ? tube([hip, lerp(hip, knee, .5)], 70, shorts, k) : ''}`

// A shirt or dress hung on the spine (neck → hip). A dress flares from the
// waist into a scalloped skirt whose hem can swing.
const bodyPath = (N, P, ws, { hem, waist = 46 } = {}) => {
  const a = unit(sub(P, N)), p = perp(a)
  const side = (point, d) => add(point, mul(p, d))
  const top = add(N, mul(a, -6)), shoulder = add(N, mul(a, 26))
  const open = `M${pt(side(top, ws * .55))} Q${pt(side(top, ws))} ${pt(side(shoulder, ws))}`
  const close = `L${pt(side(shoulder, -ws))} Q${pt(side(top, -ws))} ${pt(side(top, -ws * .55))} Z`
  if (!hem) {
    const bottom = add(P, mul(a, 34))
    return `${open} L${pt(side(bottom, ws - 4))} Q${pt(add(bottom, mul(a, 10)))} ${pt(side(bottom, 4 - ws))} ${close}`
  }
  const [left, right] = hem, down = unit(perp(sub(right, left)))
  const scallops = [1, 2, 3, 4].map(i => `Q${pt(add(lerp(left, right, (i - .5) / 4), mul(down, 16)))} ${pt(lerp(left, right, i / 4))}`).join(' ')
  return `${open} L${pt(side(P, waist))} Q${pt(add(side(P, waist + 50), mul(a, 30)))} ${pt(left)} ${scallops} Q${pt(add(side(P, -waist - 50), mul(a, 30)))} ${pt(side(P, -waist))} ${close}`
}

// `pose` gives head centre, neck, hip, arms [back, front] as shoulder–elbow–hand
// and legs [back, front] as hip–knee–ankle–toe. Seen from the side the back
// limbs sit in shade behind the body; seen from the front both arms tuck under
// the sleeves' shoulders. `k` matches the head's lines to the bigger frame.
export const figure = ({ id, skin, outfit, print, shorts, shoes, hair, flower, smile, turn = 0, tilt = 0, k = 1.45, pose, skirt }) => {
  const { head: H, neck: N, hip: P, arms: [backArm, frontArm], legs: [backLeg, frontLeg], view = 'side' } = pose
  const a = unit(sub(P, N)), p = perp(a), side = view === 'side'
  const ws = side ? 66 : 74
  const back = colour => colour && side ? shade(colour, .82) : colour
  const body = bodyPath(N, P, ws, skirt)
  const centre = skirt ? lerp(N, lerp(...skirt.hem, .5), .5) : lerp(N, P, .55)
  const neckline = [add(add(N, mul(a, -6)), mul(p, ws * .55)), add(add(N, mul(a, -6)), mul(p, -ws * .55))]
  const collar = skirt
    ? `<path d="M${pt(neckline[0])} Q${pt(add(N, mul(a, 40)))} ${pt(neckline[1])}" fill="none"/>`
    : `<path d="M${pt(neckline[0])} L${pt(add(N, mul(a, 46)))} L${pt(neckline[1])}" fill="none"/>`
  return `
  <g stroke-width="${+(6 * k).toFixed(2)}">
    <defs>${flowerPrint(id, ...print)}<clipPath id="${id}-body"><path d="${body}"/></clipPath></defs>
    ${arm(`${id}-arm-back`, backArm, back(skin), back(outfit), side ? null : id, k)}
    ${side ? '' : arm(`${id}-arm-front`, frontArm, skin, outfit, id, k)}
    ${leg(backLeg, back(skin), back(shorts), back(shoes), k)}
    ${shorts ? tube([add(P, mul(a, -24)), add(P, mul(a, 16))], 112, shorts, k) : ''}
    ${leg(frontLeg, skin, shorts, shoes, k)}
    <path d="${body}" fill="${outfit}"/>
    <g clip-path="url(#${id}-body)">${printLattice(id, centre, skirt ? [200, 240] : [110, 160])}</g>
    <path d="${body}" fill="none"/>
    ${tube([add(H, turnBy([0, 70], tilt)), add(N, mul(a, 14))], 54, skin, k)}
    ${collar}
    ${side ? arm(`${id}-arm-front`, frontArm, skin, outfit, id, k) : ''}
    <g transform="translate(${pt(H)}) rotate(${tilt})">${head({ skin, hair, flower, smile, turn, k })}</g>
  </g>`
}

// ---- Small signs that say what the body is doing.
const LINE = 8.7
const speedLines = lines => `<g fill="none" stroke-width="${LINE + 1.3}">${lines.map(([x1, y, x2]) => `<path d="M${x1} ${y} L${x2} ${y}"/>`).join('')}</g>`
const groundShadow = (cx, cy, rx) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${Math.round(rx / 9)}" fill="${INK}" opacity=".14" stroke="none"/>`
const swish = ([cx, cy], radii, from, to) => `<g fill="none" stroke-width="${LINE}">${radii.map(r => {
  const at = deg => [cx + r * Math.cos(deg * Math.PI / 180), cy + r * Math.sin(deg * Math.PI / 180)]
  return `<path d="M${pt(at(from))} A${r} ${r} 0 0 1 ${pt(at(to))}"/>`
}).join('')}</g>`
// A quaver, or two beamed together.
const music = (x, y, { pair = false, colour = '#e84a5f' } = {}) => `
  <g transform="translate(${x} ${y})" stroke-width="${LINE}">
    ${pair
      ? `<path d="M14 0 L14 -74 L74 -88 L74 -14" fill="none"/><path d="M14 -74 L74 -88 L74 -66 L14 -52 Z" fill="${INK}"/>
         <ellipse cx="0" cy="2" rx="19" ry="14" transform="rotate(-22 0 2)" fill="${colour}"/><ellipse cx="60" cy="-12" rx="19" ry="14" transform="rotate(-22 60 -12)" fill="${colour}"/>`
      : `<path d="M14 0 L14 -74 C30 -60 46 -52 40 -26" fill="none"/>
         <ellipse cx="0" cy="2" rx="19" ry="14" transform="rotate(-22 0 2)" fill="${colour}"/>`}
  </g>`

// ---- Places.
export const bure = ({ x, base, s = 1 }) => `
  <g transform="translate(${x} ${base}) scale(${s})" stroke-width="6">
    <path d="M-52 0 L-52 -70 L52 -70 L52 0 Z" fill="#e7c28a"/>
    ${[-34, -17, 17, 34].map(px => `<path d="M${px} -66 L${px} -4" stroke-width="3" stroke="#a87a3f"/>`).join('')}
    <path d="M-16 0 L-16 -44 C-16 -52 16 -52 16 -44 L16 0 Z" fill="#5b3a22"/>
    <path d="M-70 -66 L-30 -150 L30 -150 L70 -66 Z" fill="#c98b3f"/>
    ${[-50, -32, -14, 4, 22, 40].map(px => `<path d="M${px - 4} -78 L${px + 8} -138" stroke-width="3" stroke="#8c5a24"/>`).join('')}
    <path d="M-40 -150 L40 -150" stroke-width="9"/>
    <path d="M-44 -162 L-34 -150 M44 -162 L34 -150" stroke-width="6"/>
  </g>`

export const palm = ({ x, base, top, lean = 1 }) => `
  <g stroke-width="6">
    <path d="M${x - 9} ${base} C${x - 6} ${base - 80} ${top[0] - 14 * lean} ${top[1] + 60} ${top[0] - 5} ${top[1]} L${top[0] + 7} ${top[1] + 2} C${top[0] - 2 * lean} ${top[1] + 64} ${x + 10} ${base - 80} ${x + 10} ${base} Z" fill="#9a6a3f"/>
    ${[0.25, 0.45, 0.65].map(t => { const py = base + (top[1] - base) * t, px = x + (top[0] - x) * t * t; return `<path d="M${px - 8} ${py} L${px + 9} ${py - 3}" stroke-width="3" stroke="#6b4423"/>` }).join('')}
    ${[[-70, 10], [-44, -34], [0, -46], [46, -30], [72, 14]].map(([dx, dy]) => `<path d="M${top[0]} ${top[1]} C${top[0] + dx * .4} ${top[1] + dy - 18} ${top[0] + dx * .9} ${top[1] + dy - 6} ${top[0] + dx} ${top[1] + dy + 22} C${top[0] + dx * .8} ${top[1] + dy + 6} ${top[0] + dx * .4} ${top[1] + dy / 2 + 4} ${top[0]} ${top[1]} Z" fill="#4fa64a"/>`).join('')}
    <circle cx="${top[0] - 8}" cy="${top[1] + 12}" r="9" fill="#7a5230"/><circle cx="${top[0] + 9}" cy="${top[1] + 14}" r="9" fill="#7a5230"/>
  </g>`

export const sparkle = (x, y, s = 1) => `
  <path transform="translate(${x} ${y}) scale(${s})" d="M0 -30 C4 -8 8 -4 30 0 C8 4 4 8 0 30 C-4 8 -8 4 -30 0 C-8 -4 -4 -8 0 -30 Z" fill="#f6c443" stroke-width="${5 / s}"/>`

export const cards = {
  happy: () => symbol(BOXES.happy, [
    person({ id: 'kid', x: 330, y: 300, skin: '#8a5636', outfit: '#2f8fd0', print: ['#fffbe9', '#d9466b', '#7cc4ef'], smile: 'grin' }),
    sparkle(500, 236), sparkle(538, 300, .55), sparkle(158, 250, .7),
  ].join('')),
  family: () => symbol(BOXES.family, [
    person({ id: 'dad', x: 214, y: 288, s: .72, skin: '#74452a', outfit: '#2f8fd0', print: ['#fffbe9', '#d9466b', '#7cc4ef'], smile: 'open' }),
    person({ id: 'mum', x: 446, y: 296, s: .7, skin: '#8a5636', outfit: '#9b59c7', print: ['#fde3f2', '#f6c443', '#c99ae6'], hair: 'long', flower: true, smile: 'open', neckline: 'round' }),
    person({ id: 'child', x: 330, y: 392, s: .5, skin: '#94603d', outfit: '#f6c443', print: ['#fff7e0', '#e8603c', '#f9dc8a'], smile: 'grin', neckline: 'round' }),
  ].join('')),
  village: () => symbol(BOXES.village, `
    <rect x="6" y="472" width="647" height="66" rx="33" fill="#5fb6e6" stroke-width="6"/>
    <path d="M40 512 C60 502 80 522 100 512 M190 524 C210 514 230 534 250 524 M420 516 C440 506 460 526 480 516 M548 526 C568 516 588 536 608 526" stroke="#e8f6ff" stroke-width="5" fill="none"/>
    <path d="M24 494 C60 396 150 330 250 316 C300 300 360 300 410 316 C510 330 600 396 636 494 Z" fill="#8cc152" stroke-width="6"/>
    <path d="M60 494 C120 452 220 440 330 446 C440 440 540 452 600 494 Z" fill="#76b043" stroke="none"/>
    <path d="M24 494 L636 494" stroke-width="6"/>
    ${palm({ x: 112, base: 486, top: [138, 284], lean: 1 })}
    ${palm({ x: 552, base: 486, top: [522, 272], lean: -1 })}
    ${bure({ x: 196, base: 452, s: .62 })}
    ${bure({ x: 464, base: 446, s: .66 })}
    ${bure({ x: 330, base: 428, s: .9 })}
    <path d="M314 428 C318 452 286 466 280 494 L380 494 C374 466 342 452 346 428 Z" fill="#f1dcb0" stroke-width="6"/>
  `),
  running: () => symbol(BOXES.running, [
    groundShadow(-10, 604, 150),
    speedLines([[-250, 146, -166], [-292, 250, -186], [-254, 354, -150]]),
    figure({
      id: 'runner', skin: '#8a5636', outfit: '#2f8fd0', print: ['#fffbe9', '#d9466b', '#7cc4ef'], shorts: '#2c3e66', shoes: '#e8603c',
      smile: 'open', turn: 1, tilt: 8,
      pose: {
        head: [40, 20], neck: [14, 150], hip: [-20, 335],
        arms: [[[12, 186], [94, 242], [142, 184]], [[2, 188], [-70, 246], [-126, 222]]],
        legs: [[[-30, 335], [-86, 446], [-196, 430], [-200, 482]], [[-8, 335], [98, 392], [80, 512], [134, 524]]],
      },
    }),
  ].join('')),
  dance: () => symbol(BOXES.dance, [
    groundShadow(-30, 646, 120),
    music(196, -48, { pair: true }), music(-252, 236),
    swish([-154, 42], [52, 72], 192, 250), swish([156, 430], [50, 70], -42, 18),
    figure({
      id: 'dancer', skin: '#94603d', outfit: '#9b59c7', print: ['#fde3f2', '#f6c443', '#c99ae6'], hair: 'long', flower: true,
      smile: 'grin', tilt: -8,
      skirt: { hem: [[-120, 458], [176, 416]], waist: 50 },
      pose: {
        view: 'front', head: [0, 20], neck: [12, 150], hip: [22, 320],
        arms: [[[-48, 192], [-124, 128], [-154, 42]], [[76, 188], [160, 228], [212, 170]]],
        legs: [[[-4, 360], [-14, 488], [-22, 612], [-68, 622]], [[52, 360], [156, 430], [108, 528], [70, 548]]],
      },
    }),
  ].join('')),
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [name, make] of Object.entries(cards)) writeFileSync(join(here, `${name}.svg`), make())
  console.log(`Wrote ${Object.keys(cards).map(name => `${name}.svg`).join(', ')}`)
}
