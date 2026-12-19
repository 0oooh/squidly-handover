// Small, hand-drawn vector vocabulary. Shared definitions keep the panorama
// inexpensive; placement and silhouettes are composed separately for each reef.
export const ecologyDefinitions = `<g id="map-fan" fill="none" stroke-linecap="round">
  <path d="M0 0C-15-31-61-37-73-66Q-81-82-66-88Q-72-109-51-110Q-45-133-27-121Q-14-141 0-123Q20-138 30-120Q52-128 58-106Q78-108 76-89Q95-79 77-59C51-35 12-30 0 0Z" fill="#85566f"/>
  <path d="M0 0Q-9-58-51-101M-13-37Q-47-39-66-69M-23-57Q-17-85-30-113M-35-77l-23-7M-22-70l-21-9M0 0Q5-60 0-117M0-48Q-11-67-10-94M0-70l14-22M0 0Q17-56 49-100M17-43Q46-43 67-67M28-63Q25-86 32-110M37-77l26-13M44-58l9-16" stroke="#ce939e" stroke-width="2.5"/>
</g>
<g id="map-sponge">
  <path d="M-26 0-35-61Q-36-76-23-78Q-10-80-8-65L-3-20 6-93Q8-109 22-105Q34-101 31-86L23-13 43-57Q50-70 60-63Q70-55 63-44L42 0Z" fill="#b28268"/>
  <ellipse cx="-23" cy="-67" rx="7" ry="5" fill="#624958"/><ellipse cx="20" cy="-94" rx="7" ry="5" fill="#624958"/><ellipse cx="54" cy="-54" rx="6" ry="4" fill="#624958"/>
  <path d="m-24-46 4 23M16-75l-5 38m37 1-9 18" stroke="#dbb283" stroke-width="4" stroke-linecap="round"/>
</g>
<g id="map-seagrass" fill="none" stroke-linecap="round">
  <path d="M0 0Q-35-42-18-93M0 0Q25-39 12-72M-1 0Q-6-44-3-122M0 0Q-47-23-48-57M0 0Q42-14 45-52" stroke="#36776f" stroke-width="9"/>
  <path d="M-1 0Q-6-44-3-122M0 0Q25-39 12-72" stroke="#6a9a80" stroke-width="4"/>
</g>
<g id="map-starfish"><path d="m0-23 8 15 19 1-13 13 3 19L0 16-17 25l3-19-13-13 19-1Z" fill="#d79983"/><path d="M0-12V8m-14-10 14 10 14-10M-9 18 0 8l9 10" fill="none" stroke="#f1c4a0" stroke-width="2" stroke-linecap="round"/></g>
<g id="map-pearl-bed"><ellipse rx="61" ry="18" fill="#1e3f54"/><path d="M-55-3Q-34-47-12-29Q7-62 30-32Q54-36 57-4Z" fill="#59628b"/><path d="m-38-8 9-13m22 12 8-20m24 23 9-13" stroke="#9298b5" stroke-width="6" stroke-linecap="round"/><circle cx="4" cy="-9" r="12" fill="#e7d8c4"/><circle cx="1" cy="-13" r="4" fill="#fff0d5"/></g>
<g id="map-column"><path d="M-23 0-19-105 20-111 24 0Z" fill="#416d76"/><path d="M-19-105-29-118 11-130 30-115 20-111Z" fill="#7b9d9b"/><path d="m-7-92-2 66M8-80l2 51" stroke="#719792" stroke-width="5"/><path d="m-18-64 17 9-6 18 29 12" fill="none" stroke="#2c535f" stroke-width="3"/><path d="M-32-2h65v14h-65Z" fill="#6e9090"/></g>
<g id="map-fish"><path d="M-19 0Q-1-19 21 0Q-1 19-19 0L-34-12v24Z" fill="currentColor"/><circle cx="10" cy="-2" r="2" fill="#102e42"/></g>
<g id="map-ray" fill="#35596f"><path d="M0-12Q-26-48-67-35Q-60-2-14 15Q0 27 14 15Q60-2 67-35Q26-48 0-12Z"/><path d="M0 10Q-7 45 9 68Q-5 41 5 12Z"/><path d="M-49-28Q-30-29-12-10M49-28Q30-29 12-10" fill="none" stroke="#507687" stroke-width="3"/></g>
<g id="map-jelly"><path d="M-23 0Q-24-43 0-44Q24-43 23 0Q12 8 0 1Q-12 8-23 0Z" fill="#779baa"/><path d="M-12-27Q-8-36 0-35" fill="none" stroke="#b3c9c8" stroke-width="3" stroke-linecap="round"/><path d="M-13 7q-8 12 0 22t-2 23M0 8q8 12 0 23t3 23M13 7q-8 12 0 22t-2 16" fill="none" stroke="#527589" stroke-width="3" stroke-linecap="round"/></g>`

const use = (id, x, y, scale = 1, extra = '') => {
  const motion = { seagrass: 'sway', fan: 'sway', jelly: 'float', ray: 'glide' }[id]
  const shape = `<use href="#map-${id}" ${extra}/>`
  // Keep the authored anchor/scale outside the animated local transform.
  const content = motion ? `<g class="map-life map-life-${motion}" style="--life-delay:-${Math.abs(x + y) % 13}s">${shape}</g>` : shape
  return `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`
}

// Small narrative details belong to the landmark, not to the navigation UI.
export const landmarkDetails = [
  `<path d="m-94-57-13-31 11-18 13 24-1 25m163 3 8-25 11 8-1 17" fill="#72b4b4"/>
   <path d="m-96-99 4 29m174-9-3 16" stroke="#bad6cb" stroke-width="3" stroke-linecap="round"/>
   <path d="m-39-61 7-10 7 10m16-1 6-8 7 8" fill="#2e5669"/>
   <path d="m-28-172 9-7 8 5m37 18 7-10 7 5" fill="none" stroke="#50648e" stroke-width="3"/>
   <g fill="#abc9bd"><circle cx="-109" cy="-122" r="3"/><circle cx="-103" cy="-132" r="2"/><circle cx="93" cy="-109" r="2"/></g>`,
  `<path d="m-23-206 23-12 23 12-23 12Z" fill="#508985"/><path d="m-12-206 12-6 12 6-12 6Z" fill="#c5d6b3"/>
   <path d="m-98-90 13 4-4 13m182-57-12 6 2 13" fill="none" stroke="#ad7d55" stroke-width="3"/>
   <path d="M-82-56q-22-15-27-38m12 29-14-4m11-5 5-13M79-56q22-12 28-37m-15 28 16-3" fill="none" stroke="#527f74" stroke-width="5" stroke-linecap="round"/>
   ${use('starfish', -120, -63, .35)}`,
  `<path d="m0-180 10 20 20 10-20 9-10 21-10-21-20-9 20-10Z" fill="#efd5a2"/>
   <path d="m0-180 0 30 30 0-20 9-10 21v-30h-30l20-10Z" fill="#c29cab"/>
   <circle cy="-150" r="5" fill="#fff0cc"/>
   <path d="M-47-56q45-13 88 0" fill="none" stroke="#e7cbe1" stroke-width="3" stroke-linecap="round"/>
   <g fill="#ddc0e4"><circle cx="-92" cy="-154" r="3"/><circle cx="-73" cy="-180" r="2"/><circle cx="89" cy="-156" r="3"/></g>`,
  `<path d="m-100-147 20 0m-22 36h19m67-36h20m-18 36h20" stroke="#527b87" stroke-width="3"/>
   <path d="M-116-62q-19-41-8-74m2 31-17-15m14 2 14-13M115-60q18-31 13-67m-4 35 15-11" fill="none" stroke="#6c9989" stroke-width="5" stroke-linecap="round"/>
   <path d="M-124-138q-22-13-18-33 24 6 18 33m15 7q-3-23 17-30 4 22-17 30m36-27 6 6-6 6-6-6Z" fill="#79a68f"/>`,
  `<path d="M-51-53q5-12 17-12m69 9q12-7 20 1" fill="none" stroke="#f0c7ad" stroke-width="3" stroke-linecap="round"/>
   <path d="M46-111q0-17 13-17t13 17v12H46Z" fill="#ffe4af"/>
   <path d="M59-125v23m-11-10h23" stroke="#b47b7c" stroke-width="3"/>
   <path d="M-102-65q-16-27-11-54m0 23-15-10m13 0 16-17" fill="none" stroke="#b78c9e" stroke-width="5" stroke-linecap="round"/>
   ${use('starfish', 105, -62, .38)}`,
]

export const reefHabitats = layout => layout.sections.map((s, i) => {
  const x = s.landmark.x, y = s.landmark.y, end = s.right
  // Every habitat stays outside the playable ribbon (roughly y -80..+170).
  const scenes = [
    `${use('reef', x - 240, y - 190, 1.45)}${use('reef', x + 530, y - 270, '.95 .7')}
      ${use('seagrass', x + 260, y + 320, 1.5)}${use('seagrass', x + 318, y + 325, .8)}
      ${use('fan', end - 160, y + 270, 1.15)}${use('starfish', x + 435, y + 246, .6)}
      ${use('ray', x + 385, y - 330, 1.1)}${use('jelly', x + 720, y - 238, .65)}`,
    `${use('column', x + 400, y - 220, '1.3 1.3')}${use('column', x + 470, y - 230, '.7 .7')}
      <path d="M${x + 320} ${y - 199}h210l-22 17h-172Z" fill="#264d5e"/>
      ${use('column', end - 150, y + 305, '.85 .85')}${use('fan', end - 115, y + 314, .9)}
      ${use('sponge', x + 235, y + 290, .85)}${use('starfish', x + 370, y + 290, .7)}
      ${use('seagrass', x - 210, y + 70, .8)}`,
    `${use('fan', x + 295, y - 190, 1.6)}${use('fan', x + 370, y - 177, '.75 .9')}
      ${use('pearl-bed', x + 515, y + 255, 1.3)}${use('fan', x + 695, y + 295, 1.3)}
      ${use('sponge', end - 180, y - 223, .8)}${use('jelly', x + 510, y - 340, 1)}
      ${use('jelly', x + 578, y - 290, .55)}${use('starfish', x + 300, y + 246, .6)}`,
    `${use('reef', x + 380, y - 202, '1.6 .9')}${use('column', x + 465, y - 240, .7)}
      ${use('reef', end - 150, y + 320, '1.3 .85')}${use('seagrass', end - 185, y + 265, 1.1)}
      ${use('sponge', x + 225, y + 310, .85)}${use('ray', x + 640, y - 300, '-.8 .8')}`,
    `${use('fan', x + 330, y - 170, 1.5)}${use('sponge', x + 400, y - 174, .9)}
      ${use('seagrass', x + 220, y + 300, 1.25)}${use('pearl-bed', x + 375, y + 250, .75)}
      ${use('fan', end - 140, y + 300, 1.35)}${use('sponge', end - 70, y + 301, .75)}
      ${use('starfish', x + 610, y + 269, .9)}${use('seagrass', end - 165, y - 195, 1.3)}`,
  ]
  const fish = [[.27, -245, .45], [.32, -230, .65], [.37, -245, .5], [.42, -221, .35]]
    .map(([t, dy, size]) => use('fish', x + (end - x) * t, y + dy, i % 2 ? -size : size)).join('')
  return `<g class="map-habitat" data-habitat="${i}" pointer-events="none">${scenes[i] ?? ''}
    <g class="map-life map-life-school" style="--school-travel:${i % 2 ? -160 : 160}px;--life-delay:-${i * 3 + 4}s" color="${['#63999e', '#79a79d', '#ab9cb8', '#62989a', '#c8b592'][i]}">${fish}</g>
    <g fill="#6c989a" opacity=".6">${[0, 1, 2, 3, 4].map(n => `<circle cx="${x + 110 + n * 137}" cy="${y - 280 - (n % 3) * 38}" r="${n % 2 ? 2 : 3}"/>`).join('')}</g>
  </g>`
}).join('')
