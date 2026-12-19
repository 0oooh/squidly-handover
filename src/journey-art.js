import { journeySize, journeyStops } from './journey-data.js'
import { ecologyDefinitions, reefHabitats, landmarkDetails } from './journey-ecology.js'

// Original, editable vector artwork. No embedded bitmaps, filters, generated
// textures or pixel-sized drawing surface: the browser draws paths at its DPR.
const landmarks = [
  `<path d="M-117-52Q-139-81-112-136L-85-181Q-66-207-35-206L-5-225Q17-234 42-214L64-191Q101-194 112-160L129-99Q140-64 109-49Z" fill="#7585bb"/>
   <path d="M-114-62-93-129-65-180-28-191-3-215 16-204-3-169-57-153-77-102-72-57Z" fill="#a4b0d5"/>
   <path d="M14-205 49-182 77-180 99-143 108-68 85-55 67-143 28-161Z" fill="#536498"/>
   <path d="M-67-52V-113Q-66-166-18-168H10Q62-161 68-114L76-52Z" fill="#293d61"/>
   <path d="M-47-53V-105Q-44-145-10-147H9Q-17-125-12-52Z" fill="#1b304f"/>
   <path d="m-95-158 16-14m46-32 14-5m97 57 13 28" stroke="#c9d2e5" stroke-width="7" stroke-linecap="round"/>
   <path d="M-114-61Q-100-78-87-68L-74-52H-124ZM78-51 91-77Q115-83 126-50Z" fill="#8798c3"/>
   <use href="#map-kelp" transform="translate(-113 -55) scale(.75)"/>
   <use href="#map-coral" transform="translate(106 -42) scale(.65)"/>`,
  `<path d="M-111-55V-157Q-110-192-80-208Q0-255 80-208Q110-192 111-157V-55Z" fill="#d89c60"/>
   <path d="M-93-57V-154Q-93-179-69-193Q0-231 69-193Q94-179 94-154V-57Z" fill="#f1ce96"/>
   <path d="M-64-58V-148Q-64-169-44-182Q0-207 44-182Q64-169 64-148V-58Z" fill="#336477"/>
   <path d="M-50-59V-147Q-50-163-31-175L-4-186V-58ZM5-185 34-173Q51-163 51-146V-58Z" fill="#5f9aab"/>
   <path d="M-35-161V-76M34-161V-76" stroke="#7cb4bf" stroke-width="9" stroke-linecap="round"/>
   <path d="M-59-106H59" stroke="#336477" stroke-width="13"/>
   <circle cx="0" cy="-110" r="17" fill="#f4d799"/><path d="M0-116v12" stroke="#ab7947" stroke-width="5" stroke-linecap="round"/>
   <path d="M-104-158h29m105 0h-29M-65-209l12 18M61-211l-11 20M-99-112h26m146 0h26" stroke="#c18c56" stroke-width="6"/>
   <rect x="-122" y="-65" width="244" height="20" rx="10" fill="#eabe81"/>
   <use href="#map-coral" transform="translate(-122 -40) scale(.8)"/>
   <use href="#map-kelp" transform="translate(114 -53) scale(.75)"/>`,
  `<use href="#map-kelp" transform="translate(-110 -48) scale(1.1)"/>
   <use href="#map-kelp" transform="translate(115 -51) scale(-.8 .8)"/>
   <path d="M-33-61Q-111-101-122-151Q-127-174-100-181Q-101-210-67-211Q-59-239-29-228Q-9-254 15-231Q44-248 62-218Q95-221 99-193Q130-181 118-150Q106-110 33-61Z" fill="#9672bd"/>
   <path d="M-27-75Q-98-113-108-153Q-111-166-94-172Q-88-192-64-190Q-52-219-27-208Q-8-232 14-210Q38-224 53-203Q80-205 85-181Q108-175 106-155Q95-115 28-75Z" fill="#c5a0e3"/>
   <path d="M-91-166Q-81-126-14-76M-62-191Q-62-139-8-76M-26-209Q-27-147-1-75M14-211Q27-148 7-76M53-201Q65-146 14-76M86-178Q87-132 22-76" fill="none" stroke="#e1c9ef" stroke-width="8" stroke-linecap="round"/>
   <path d="M-35-65Q0-82 37-64L24-43H-23Z" fill="#b78bd8"/>
   <path d="M-83-109Q-62-95-45-93" fill="none" stroke="#e6d4f4" stroke-width="6" stroke-linecap="round"/>
   <use href="#map-coral" transform="translate(99 -41) scale(.62)"/>`,
  `<path d="M-86-54V-119Q-86-150-47-157H57Q90-149 90-117V-54Z" fill="#e4aea5"/>
   <path d="M-98-131Q-100-165-57-176Q-52-207-17-207Q-10-242 22-235Q57-230 50-201Q91-189 96-161Q111-145 98-130Z" fill="#aa8bc7"/>
   <path d="M-75-151Q-79-171-44-173Q-42-197-16-194Q-9-224 13-218Q33-214 26-198Q67-188 70-164Q93-153 81-145" fill="none" stroke="#d9c2e9" stroke-width="11" stroke-linecap="round"/>
   <path d="M-22-54V-91Q-22-113 0-113Q23-113 23-91V-54Z" fill="#754f73"/>
   <path d="M-11-54V-89Q-11-102 0-102Q10-102 10-89V-54Z" fill="#ffe2a0"/>
   <circle cx="-49" cy="-118" r="16" fill="#fff0c9"/><path d="M-49-130v24m-12-12h24" stroke="#b87e78" stroke-width="4"/>
   <rect x="-100" y="-59" width="202" height="16" rx="8" fill="#ce958e"/>
   <use href="#map-kelp" transform="translate(-94 -46) scale(.6)"/>
   <use href="#map-coral" transform="translate(104 -43) scale(.7)"/>`,
]

const tideLandmark = `<path d="M-112-52V-181h44v129m136 0v-129h44v129" fill="#80a3ae"/>
  <path d="M-122-189h64v28h-64m180-28h64v28H58" fill="#afc8c9"/>
  <path d="M-70-63V-156Q0-213 70-156v93Z" fill="#396878"/>
  <path d="M-45-67v-91m30 79v-92m30 92v-92m30 104v-91" stroke="#65909b" stroke-width="12" stroke-linecap="round"/>
  <circle cx="0" cy="-130" r="38" fill="#d89c60" stroke="#f1ce96" stroke-width="8"/>
  <path d="M0-160v60m-30-30h60m-51-21 42 42m0-42-42 42" stroke="#986b46" stroke-width="7"/>
  <circle cx="0" cy="-130" r="11" fill="#f1ce96"/>
  <rect x="-126" y="-66" width="252" height="21" rx="9" fill="#afc8c9"/>
  <use href="#map-coral" transform="translate(-117 -43) scale(.7)"/>`

const horizontalTerrain = layout => {
  const ridge = [{ x: -1500, y: 580 }, ...layout.sections.flatMap(section => [
    { x: section.left, y: section.landmark.y + 20 },
    { x: section.center.x, y: section.landmark.y - 25 },
    { x: section.right, y: section.landmark.y + 15 },
  ]), { x: layout.size.width + 1500, y: 580 }]
  const curve = points => points.slice(1).map((point, i) => {
    const before = points[i], mid = (before.x + point.x) / 2
    return `C${mid} ${before.y} ${mid} ${point.y} ${point.x} ${point.y}`
  }).join(' ')
  const shifted = amount => ridge.map(point => ({ x: point.x, y: point.y + amount }))
  const band = (top, bottom) => {
    const a = shifted(top), b = shifted(bottom).reverse()
    return `M${a[0].x} ${a[0].y} ${curve(a)} L${b[0].x} ${b[0].y} ${curve(b)}Z`
  }
  const contour = (offset, color, width) => {
    const p = shifted(offset)
    return `<path d="M${p[0].x} ${p[0].y} ${curve(p)}" fill="none" stroke="${color}" stroke-width="${width}"/>`
  }
  return `<path d="${band(-580, 610)}" fill="#0c2a3d"/>
    <path d="${band(-410, 465)}" fill="#103448"/>
    ${contour(-388, '#173f51', 2)}${contour(430, '#173f51', 3)}
    <path d="${band(-180, 320)}" fill="#174353"/>
    <path d="${band(-149, 293)}" fill="#215463"/>
    <path d="${band(-110, 256)}" fill="#295d68"/>
    ${contour(-101, '#39727a', 3)}
    ${layout.sections.map((s, i) => {
      const x = s.landmark.x, y = s.landmark.y, w = s.right - x
      return `<g class="map-sandbanks" transform="translate(${x} ${y})">
        <path d="M180 209Q${w * .45} 158 ${w - 30} 206Q${w + 95} 244 ${w - 26} 278Q${w * .5} 309 171 271Q110 250 180 209Z" fill="${['#386775', '#426f73', '#446575', '#396575', '#507a78'][i]}"/>
        <path d="M205 229Q${w * .53} 200 ${w - 45} 233M234 251Q${w * .52} 225 ${w - 103} 252" fill="none" stroke="#82a29b" stroke-opacity=".28" stroke-width="3" stroke-linecap="round"/>
        <path d="M150-222Q${w * .4}-285 ${w - 55}-238Q${w + 20}-210 ${w - 60}-195Q${w * .5}-162 150-222Z" fill="#1b4558"/>
        <g fill="#669093" opacity=".6">${[0, 1, 2, 3, 4, 5].map(n => `<ellipse cx="${170 + n * (w - 200) / 6}" cy="${196 + (n % 3) * 37}" rx="${n % 2 ? 4 : 7}" ry="2"/>`).join('')}</g>
      </g>`
    }).join('')}
    ${reefHabitats(layout)}
    <g fill="none" stroke="#244a5d" stroke-width="2" stroke-linecap="round">
      ${layout.sections.map(s => `<path d="M${s.left + 100} 70q130-26 265 2t270 0m-440 24q100-12 190 5M${s.left + 120} 925q170-33 360-6t230-8"/>`).join('')}
    </g>`
}

export const journeyArtwork = (layout = null) => {
  const size = layout?.size ?? journeySize
  const positions = layout ? layout.sections.map(section => section.landmark)
    : journeyStops.map(stop => ({ x: stop.x * journeySize.width / 100, y: stop.y * journeySize.height / 100 }))
  const chapterArt = [landmarks[0], landmarks[1], landmarks[2], tideLandmark, landmarks[3]]
  return `<svg class="journey-vector" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size.width} ${size.height}" aria-hidden="true" focusable="false">
  <defs>
    ${ecologyDefinitions}
    <g id="map-kelp" fill="#377d78">
      <path d="M-4 0C-27-25 3-44-15-73Q-27-91-12-116C-14-84 15-69 9-47Q-4-21 4 0Z"/>
      <path d="M3 0Q-2-24 16-48T28-96Q51-64 30-42T10 0Z" fill="#2e686b"/>
      <path d="M-7 0Q-42-17-29-42T-36-81Q-9-62-16-40T0 0Z" fill="#42827d"/>
    </g>
    <g id="map-coral" fill="none" stroke="#b97583" stroke-width="13" stroke-linecap="round" stroke-linejoin="round">
      <path d="M0 0v-60M0-25Q-23-25-23-46v-13M0-43Q20-39 20-61v-8"/>
    </g>
    <g id="map-shelf">
      <path d="M-162-28Q-183-58-147-80L-94-102Q-56-111-11-94Q53-109 103-91Q159-89 169-53Q180-22 140-8Q84 16 24 3Q-42 22-96 4Q-142 2-162-28Z" fill="#123c4e"/>
      <path d="M-162-42Q-183-72-147-94L-94-116Q-56-125-11-108Q53-123 103-105Q159-103 169-67Q180-36 140-22Q84 2 24-11Q-42 8-96-10Q-142-12-162-42Z" fill="#205766"/>
      <path d="M-118-27h22m153-2h19m34-26h13" stroke="#357580" stroke-width="6" stroke-linecap="round"/>
    </g>
    <g id="map-reef">
      <path d="M-120 10-145-42-112-104-42-123 8-100 69-110 124-56 99 9Z" fill="#14384d"/>
      <path d="m-145-42 54-43 65 4 34-19-50-23-70 19Z" fill="#295467"/>
      <path d="M-91-85-57-17 4-1-26-81Z" fill="#1f465c"/>
      <use href="#map-kelp" transform="translate(-100 -26) scale(1.25)"/>
      <use href="#map-kelp" transform="translate(85 -10) scale(-.9 1.6)"/>
      <use href="#map-coral" transform="translate(3 4) scale(.8)"/>
    </g>
    <pattern id="map-distant-reefs" x="-400" y="-300" width="1380" height="960" patternUnits="userSpaceOnUse">
      <path d="M-160 670Q200 390 370 640T860 560T1540 610V1060H-160Z" fill="#0c2a40"/>
      <path d="M-150 704Q190 440 380 676T870 600T1550 660" fill="none" stroke="#12384c" stroke-width="20"/>
      <use href="#map-reef" transform="translate(112 650) scale(1.9)" opacity=".6"/>
      <use href="#map-reef" transform="translate(900 280) scale(-1.6 1.5)" opacity=".6"/>
      <use href="#map-kelp" transform="translate(480 420) scale(2)"/>
      <path d="m300 130 65-12m330 613 70 8m438-273 48-9" stroke="#214858" stroke-width="7" stroke-linecap="round"/>
    </pattern>
  </defs>
  <g class="map-terrain" pointer-events="none">
    <rect x="-6000" y="-6000" width="${size.width + 12000}" height="14000" fill="#071e32"/>
    ${layout ? '' : `<rect x="-6000" y="-6000" width="${size.width + 12000}" height="14000" fill="url(#map-distant-reefs)"/>`}
    <g ${layout ? 'display="none"' : ''}>
    <path d="M-1080 700Q-650 310-160 588T502 333Q733 158 1008 255T1510 95Q1880-180 2420 28L2670 433Q2060 220 1680 551T1026 805Q659 1030 316 855T-458 1042Q-862 1280-1170 974Z" fill="#103449"/>
    <path d="M-940 745Q-610 460-151 697T533 438Q725 304 1003 374T1563 247Q1900 29 2270 145L2410 371Q2040 325 1613 644T1051 886Q732 949 341 876T-402 1093Q-745 1218-990 951Z" fill="#174557"/>
    <path d="M-913 767Q-602 496-170 726T541 461Q728 329 1002 400T1575 277Q1900 58 2254 174" fill="none" stroke="#225668" stroke-width="15" stroke-linecap="round"/>
    <path d="M-500 1230Q-218 939 185 1080T818 1236Q1260 1034 1650 1190T2450 1130V1530H-500Z" fill="#0c2b40"/>
    ${[[-400, 530, 1.7], [-120, 270, 1.3], [170, 1010, 1.3], [605, 1020, 1.4], [1000, 120, 1.1], [1610, 640, 1.6], [1820, 180, 1.9], [1550, 1050, 1.3]].map(([x, y, scale]) => `<use href="#map-reef" transform="translate(${x} ${y}) scale(${scale})"/>`).join('')}
    <g fill="none" stroke="#2d6170" stroke-width="5" stroke-linecap="round"><path d="m220 755 68 9m211-208 58-9m382 65 61 10m474-287 39-6m-1360 222 49-7M270 870l80 13m730 71 74-12"/></g>
    </g>
    ${layout ? horizontalTerrain(layout) : ''}
  </g>
  <g ${layout ? 'display="none"' : ''} fill="none" stroke="#25566d" stroke-width="7" stroke-linecap="round" pointer-events="none">
    <path d="M120 278q22 13 44 0m19 0q22 13 44 0M506 242q22 13 44 0m19 0q22 13 44 0M900 780q22 13 44 0m19 0q22 13 44 0M1280 807q22 13 44 0m19 0q22 13 44 0M497 873q22 13 44 0m19 0q22 13 44 0"/>
  </g>
  <g ${layout ? 'display="none"' : ''} fill="#40737b" pointer-events="none"><ellipse cx="578" cy="667" rx="14" ry="8"/><ellipse cx="604" cy="686" rx="8" ry="5"/><ellipse cx="1028" cy="326" rx="13" ry="8"/></g>
  ${positions.map((point, index) => `<g class="map-landmark" data-landmark="${index}" transform="translate(${point.x} ${point.y})">
    <rect class="map-landmark-hit" x="-175" y="-255" width="350" height="285" fill="transparent"/>
    <g class="map-landmark-art"><use href="#map-shelf"/>${chapterArt[index]}${landmarkDetails[index]}</g>
  </g>`).join('')}
</svg>`
}
