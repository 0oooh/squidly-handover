import {
  clone,
  createDefaultDefinition,
  createExpressionKey,
  loadDefinition,
  persistDefinition,
  validateDefinition,
} from './model.js'
import { createMascot } from './runtime.js'

const panel = document.querySelector('#panel')
const stage = document.querySelector('#stage-canvas')
const saveState = document.querySelector('#save-state')
const previewTitle = document.querySelector('#preview-title')
const motionStatus = document.querySelector('#motion-status')
const playIcon = document.querySelector('#play-icon')
const toast = document.querySelector('#toast')
const importFile = document.querySelector('#import-file')

let definition = loadDefinition()
const query = new URLSearchParams(location.search)
const requestedTab = query.get('tab')
const requestedExpression = query.get('expression')
const requestedAnimation = query.get('motion')
const requestedMode = query.get('mode')
if (requestedMode === '2d') definition.appearance.renderMode = 'rigged-2d'
if (requestedMode === '3d') definition.appearance.renderMode = 'projected-3d'
let activeTab = ['design', 'expressions', 'motions', 'export'].includes(requestedTab)
  ? requestedTab
  : 'design'
let selectedExpression = definition.expressions[requestedExpression] ? requestedExpression : 'neutral'
let selectedAnimation = definition.animations[requestedAnimation]
  ? requestedAnimation
  : Object.keys(definition.animations)[0]
let toastTimer = 0
let saveTimer = 0
let lastStatusUpdate = 0

const mascot = createMascot('#mascot-host', {
  definition,
  animation: selectedAnimation,
})

const escapeHtml = value =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')

const titleCase = value => value.charAt(0).toUpperCase() + value.slice(1).replaceAll('-', ' ')

const setPath = (target, path, value) => {
  const parts = path.split('.')
  const final = parts.pop()
  const parent = parts.reduce((current, key) => current[key], target)
  parent[final] = value
}

const getPath = (target, path) =>
  path.split('.').reduce((current, key) => current[key], target)

const optionList = (values, selected) =>
  values
    .map(({ value, label }) =>
      `<option value="${escapeHtml(value)}"${value === selected ? ' selected' : ''}>${escapeHtml(label)}</option>`,
    )
    .join('')

const expressionOptions = selected =>
  optionList(
    Object.entries(definition.expressions).map(([value, item]) => ({ value, label: item.label })),
    selected,
  )

const showToast = message => {
  clearTimeout(toastTimer)
  toast.textContent = message
  toast.classList.add('visible')
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 2400)
}

const scheduleSave = () => {
  clearTimeout(saveTimer)
  saveState.innerHTML = '<i></i> Saving…'
  saveTimer = setTimeout(() => {
    const result = persistDefinition(definition)
    saveState.innerHTML = result.ok ? '<i></i> Saved locally' : '<i></i> Not saved'
  }, 240)
}

const updateStageColor = () => {
  stage.style.setProperty('--stage', definition.appearance.stageColor)
  stage.style.backgroundColor = definition.appearance.stageColor
}

const commitDefinition = ({ preview = activeTab } = {}) => {
  const validation = validateDefinition(definition)
  if (!validation.ok) {
    saveState.innerHTML = '<i></i> Finish this field to save'
    return
  }
  scheduleSave()
  updateStageColor()
  mascot.setDefinition(definition)
  if (preview === 'expressions') mascot.setExpression(selectedExpression)
  if (preview === 'motions') mascot.play(selectedAnimation)
}

const rangeField = ({ label, path, value, min, max, step = 1, scope = 'appearance' }) => `
  <label class="field">
    <span class="range-label">${escapeHtml(label)}</span>
    <span class="range-control">
      <input
        type="range"
        min="${min}"
        max="${max}"
        step="${step}"
        value="${value}"
        data-scope="${scope}"
        data-path="${path}"
      />
      <output class="value-output">${Number(value).toFixed(step < 1 ? 2 : 0)}</output>
    </span>
  </label>`

const colorField = (label, path) => {
  const value = getPath(definition, path)
  return `
    <label class="field">
      <span>${escapeHtml(label)}</span>
      <span class="color-control">
        <input type="color" value="${value}" data-scope="definition" data-path="${path}" />
        <code>${value}</code>
      </span>
    </label>`
}

const panelHeading = (title, description) => `
  <div class="panel-heading">
    <h2>${escapeHtml(title)}</h2>
    <p>${escapeHtml(description)}</p>
  </div>`

const renderDesign = () => {
  const a = definition.appearance
  return `
    ${panelHeading('Shape the character', 'Tune one stable vector mascot. Every expression and game animation inherits these choices.')}
    <section class="render-mode-block">
      <div class="section-title"><h3>Renderer</h3><span>Compare live</span></div>
      <div class="mode-switch" role="group" aria-label="Mascot renderer">
        <button type="button" data-action="set-render-mode" data-mode="projected-3d" aria-pressed="${a.renderMode === 'projected-3d'}">
          <strong>Projected 3D</strong>
          <span>Full spatial turning</span>
        </button>
        <button type="button" data-action="set-render-mode" data-mode="rigged-2d" aria-pressed="${a.renderMode === 'rigged-2d'}">
          <strong>Rigged 2D</strong>
          <span>Lightweight for games</span>
        </button>
      </div>
    </section>
    <section class="section-block">
      <div class="section-title"><h3>Identity</h3><span>One source of truth</span></div>
      <label class="field">
        <span>Character name</span>
        <input class="text-input" value="${escapeHtml(definition.name)}" data-scope="definition" data-path="name" data-refresh="true" />
      </label>
    </section>
    <section class="section-block">
      <div class="section-title"><h3>Palette</h3><span>SVG-safe solid colours</span></div>
      <div class="control-grid">
        ${colorField('Body', 'appearance.bodyColor')}
        ${colorField('Eyes', 'appearance.eyeColor')}
        ${colorField('Stage', 'appearance.stageColor')}
      </div>
    </section>
    <section class="section-block">
      <div class="section-title"><h3>Silhouette</h3><span>Soft, readable, squid-like</span></div>
      <div class="control-grid">
        ${rangeField({ label: 'Body width', path: 'bodyWidth', value: a.bodyWidth, min: 160, max: 280 })}
        ${rangeField({ label: 'Body height', path: 'bodyHeight', value: a.bodyHeight, min: 210, max: 330 })}
        ${rangeField({ label: 'Tentacle length', path: 'tentacleLength', value: a.tentacleLength, min: 45, max: 130 })}
        ${rangeField({ label: 'Tentacle width', path: 'tentacleWidth', value: a.tentacleWidth, min: 50, max: 105 })}
        ${rangeField({ label: 'Tentacle spacing', path: 'tentacleSpread', value: a.tentacleSpread, min: 0.45, max: 1.05, step: 0.01 })}
      </div>
    </section>
    <section class="section-block">
      <div class="section-title"><h3>Face</h3><span>Eyes do the acting</span></div>
      <div class="control-grid">
        ${rangeField({ label: 'Eye width', path: 'eyeWidth', value: a.eyeWidth, min: 10, max: 34 })}
        ${rangeField({ label: 'Eye height', path: 'eyeHeight', value: a.eyeHeight, min: 25, max: 72 })}
        ${rangeField({ label: 'Eye spacing', path: 'eyeSpacing', value: a.eyeSpacing, min: 38, max: 94 })}
      </div>
    </section>`
}

const poseRange = (label, path, min, max, step = 1) =>
  rangeField({
    label,
    path,
    value: getPath(definition.expressions[selectedExpression].pose, path),
    min,
    max,
    step,
    scope: 'expression',
  })

const renderExpressions = () => {
  const expression = definition.expressions[selectedExpression]
  const chips = Object.entries(definition.expressions)
    .map(([key, item]) => `
      <button class="choice-chip" type="button" data-action="select-expression" data-key="${escapeHtml(key)}" aria-pressed="${key === selectedExpression}">
        ${escapeHtml(item.label)}
      </button>`)
    .join('')

  return `
    ${panelHeading('Direct the expression', 'Pose each eye independently, then add restrained body language. Asymmetry keeps the face feeling alive.')}
    <div class="chip-list">${chips}</div>
    <section class="section-block">
      <div class="section-title"><h3>Selected pose</h3><span>${escapeHtml(selectedExpression)}</span></div>
      <label class="field">
        <span>Expression name</span>
        <input class="text-input" value="${escapeHtml(expression.label)}" data-scope="expression-meta" data-path="label" data-refresh="true" />
      </label>
      <div class="action-row">
        <button class="secondary-button" type="button" data-action="duplicate-expression">Duplicate pose</button>
        <button class="danger-button" type="button" data-action="delete-expression" ${selectedExpression === 'neutral' ? 'disabled' : ''}>Delete</button>
      </div>
    </section>
    <details class="subsection" open>
      <summary>Body direction</summary>
      <div class="subsection-content control-grid">
        ${poseRange('Look up / down', 'body.pitch', -24, 24)}
        ${poseRange('Turn left / right', 'body.yaw', -28, 28)}
        ${poseRange('Head tilt', 'body.roll', -22, 22)}
        ${poseRange('Squash / stretch', 'body.squash', -0.1, 0.13, 0.01)}
        ${poseRange('Lift', 'body.lift', -16, 18)}
      </div>
    </details>
    <details class="subsection" open>
      <summary>Gaze</summary>
      <div class="subsection-content control-grid">
        ${poseRange('Horizontal gaze', 'gaze.x', -16, 16)}
        ${poseRange('Vertical gaze', 'gaze.y', -16, 16)}
      </div>
    </details>
    <details class="subsection">
      <summary>Left eye</summary>
      <div class="subsection-content control-grid">
        ${poseRange('Width', 'eyes.left.width', 0.25, 1.8, 0.01)}
        ${poseRange('Height', 'eyes.left.height', 0.08, 1.65, 0.01)}
        ${poseRange('Horizontal', 'eyes.left.x', -12, 12)}
        ${poseRange('Vertical', 'eyes.left.y', -12, 12)}
        ${poseRange('Rotation', 'eyes.left.rotation', -30, 30)}
      </div>
    </details>
    <details class="subsection">
      <summary>Right eye</summary>
      <div class="subsection-content control-grid">
        ${poseRange('Width', 'eyes.right.width', 0.25, 1.8, 0.01)}
        ${poseRange('Height', 'eyes.right.height', 0.08, 1.65, 0.01)}
        ${poseRange('Horizontal', 'eyes.right.x', -12, 12)}
        ${poseRange('Vertical', 'eyes.right.y', -12, 12)}
        ${poseRange('Rotation', 'eyes.right.rotation', -30, 30)}
      </div>
    </details>
    <details class="subsection">
      <summary>Tentacle follow-through</summary>
      <div class="subsection-content control-grid">
        ${poseRange('Left bend', 'tentacles.offsets.0', -0.4, 0.4, 0.01)}
        ${poseRange('Centre bend', 'tentacles.offsets.1', -0.4, 0.4, 0.01)}
        ${poseRange('Right bend', 'tentacles.offsets.2', -0.4, 0.4, 0.01)}
        ${poseRange('Spread', 'tentacles.spread', -0.24, 0.28, 0.01)}
      </div>
    </details>`
}

const renderStep = (step, index, stepCount) => `
  <div class="step-card">
    <div class="step-heading">
      <strong>Beat ${index + 1}</strong>
      <button class="icon-button" type="button" data-action="delete-step" data-index="${index}" aria-label="Delete beat ${index + 1}" ${stepCount === 1 ? 'disabled' : ''}>×</button>
    </div>
    <div class="control-grid">
      <label class="field">
        <span>Expression</span>
        <select class="select-input" data-scope="step" data-index="${index}" data-path="expression">${expressionOptions(step.expression)}</select>
      </label>
      <label class="field">
        <span>Easing</span>
        <select class="select-input" data-scope="step" data-index="${index}" data-path="easing">
          ${optionList([
            { value: 'gentle', label: 'Gentle settle' },
            { value: 'spring', label: 'Soft spring' },
            { value: 'quick', label: 'Quick response' },
          ], step.easing)}
        </select>
      </label>
      <label class="field">
        <span>Hold (ms)</span>
        <input class="number-input" type="number" min="0" max="12000" step="50" value="${step.holdMs}" data-scope="step" data-index="${index}" data-path="holdMs" />
      </label>
      <label class="field">
        <span>Transition (ms)</span>
        <input class="number-input" type="number" min="0" max="4000" step="10" value="${step.transitionMs}" data-scope="step" data-index="${index}" data-path="transitionMs" />
      </label>
    </div>
  </div>`

const renderMotions = () => {
  const animation = definition.animations[selectedAnimation]
  const chips = Object.entries(definition.animations)
    .map(([key, item]) => `
      <button class="choice-chip" type="button" data-action="select-animation" data-key="${escapeHtml(key)}" aria-pressed="${key === selectedAnimation}">
        ${escapeHtml(item.label)}
      </button>`)
    .join('')

  return `
    ${panelHeading('Compose the motion', 'Build a performance from held expressions and deliberate transitions. Ambient drift and blinking stay layered underneath.')}
    <div class="chip-list">${chips}</div>
    <section class="section-block">
      <div class="section-title"><h3>Performance</h3><span>${animation.steps.length} beats</span></div>
      <div class="control-grid">
        <label class="field">
          <span>Motion name</span>
          <input class="text-input" value="${escapeHtml(animation.label)}" data-scope="animation" data-path="label" data-refresh="true" />
        </label>
        <label class="field">
          <span>Playback</span>
          <select class="select-input" data-scope="animation" data-path="playback">
            ${optionList([{ value: 'loop', label: 'Loop' }, { value: 'once', label: 'Play once' }], animation.playback)}
          </select>
        </label>
        <label class="field">
          <span>Blink character</span>
          <select class="select-input" data-scope="animation" data-path="blink">
            ${optionList(['normal', 'calm', 'bright', 'sleepy', 'none'].map(value => ({ value, label: titleCase(value) })), animation.blink)}
          </select>
        </label>
        ${rangeField({ label: 'Ambient life', path: 'ambient', value: animation.ambient, min: 0, max: 0.8, step: 0.01, scope: 'animation' })}
      </div>
      <div class="action-row">
        <button class="primary-button" type="button" data-action="play-selected">Play motion</button>
        <button class="secondary-button" type="button" data-action="duplicate-animation">Duplicate</button>
        <button class="danger-button" type="button" data-action="delete-animation" ${Object.keys(definition.animations).length === 1 ? 'disabled' : ''}>Delete</button>
      </div>
    </section>
    <section class="section-block">
      <div class="section-title"><h3>Timeline beats</h3><span>Hold first, then move</span></div>
      ${animation.steps.map((step, index) => renderStep(step, index, animation.steps.length)).join('')}
      <div class="action-row">
        <button class="secondary-button" type="button" data-action="add-step">+ Add beat</button>
      </div>
    </section>
    <p class="info-note purple">Naturalness comes from restraint: keep most holds between 1.5–5 seconds and transitions around 0.5–0.9 seconds.</p>`
}

const renderExport = () => `
  ${panelHeading('Take Squidly anywhere', 'Keep the editable source, export a lightweight SVG snapshot, or use the runtime directly in a web game.')}
  <div class="export-card">
    <h3>Editable mascot file</h3>
    <p>Includes the character design, all expressions, and every motion sequence.</p>
    <button class="primary-button" type="button" data-action="export-json">Download .squidly-mascot.json</button>
  </div>
  <div class="export-card">
    <h3>SVG snapshot</h3>
    <p>Exports the exact pose visible on stage as a compact, scalable vector.</p>
    <button class="secondary-button" type="button" data-action="export-svg">Download SVG</button>
  </div>
  <div class="export-card">
    <h3>Continue editing</h3>
    <p>Import a mascot file from this lab. Invalid or incompatible files are rejected safely.</p>
    <button class="secondary-button" type="button" data-action="import-json">Import mascot file</button>
  </div>
  <div class="export-card">
    <h3>Game integration</h3>
    <p>The same renderer can be embedded in each Squidly mini-game without a framework.</p>
    <pre class="code-sample">import { createMascot } from './src/runtime.js'

const squidly = createMascot('#guide', {
  definition,
  animation: 'listening'
})

squidly.play('celebrate')</pre>
    <button class="secondary-button" type="button" data-action="copy-code">Copy example</button>
  </div>
  <p class="info-note">The exported source is Squidly’s independent format. It contains no third-party presets, assets, or runtime code.</p>`

const renderPanel = () => {
  const renderers = {
    design: renderDesign,
    expressions: renderExpressions,
    motions: renderMotions,
    export: renderExport,
  }
  panel.innerHTML = renderers[activeTab]()
}

const selectTab = tab => {
  activeTab = tab
  document.querySelectorAll('[data-tab]').forEach(button => {
    button.setAttribute('aria-selected', String(button.dataset.tab === tab))
  })
  renderPanel()
  if (tab === 'expressions') mascot.setExpression(selectedExpression)
  else mascot.play(selectedAnimation)
}

const createUniqueKey = (collection, label, fallback) => {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || fallback
  let key = base
  let suffix = 2
  while (collection[key]) key = `${base}-${suffix++}`
  return key
}

const download = (contents, filename, type) => {
  const url = URL.createObjectURL(new Blob([contents], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

const exportJson = () => {
  download(JSON.stringify(definition, null, 2), `${definition.name.toLowerCase().replace(/\s+/g, '-')}.squidly-mascot.json`, 'application/json')
  showToast('Editable mascot downloaded')
}

const exportSvg = () => {
  download(mascot.exportSvg(), `${definition.name.toLowerCase().replace(/\s+/g, '-')}-pose.svg`, 'image/svg+xml')
  showToast('SVG pose downloaded')
}

const handleAction = actionTarget => {
  const action = actionTarget?.dataset?.action
  if (!action) return

  if (action === 'export-json') exportJson()
  if (action === 'export-svg') exportSvg()
  if (action === 'import-json') importFile.click()
  if (action === 'set-render-mode') {
    definition.appearance.renderMode = actionTarget.dataset.mode
    commitDefinition()
    renderPanel()
    showToast(actionTarget.dataset.mode === 'rigged-2d' ? 'Rigged 2D renderer active' : 'Projected 3D renderer active')
  }
  if (action === 'select-expression') {
    selectedExpression = actionTarget.dataset.key
    renderPanel()
    mascot.setExpression(selectedExpression)
  }
  if (action === 'duplicate-expression') {
    const source = definition.expressions[selectedExpression]
    const key = createExpressionKey(definition, `${source.label} copy`)
    definition.expressions[key] = clone({ ...source, label: `${source.label} copy` })
    selectedExpression = key
    commitDefinition({ preview: 'expressions' })
    renderPanel()
    showToast('Expression duplicated')
  }
  if (action === 'delete-expression') {
    if (selectedExpression === 'neutral') return showToast('Neutral is the required base pose')
    const usedBy = Object.values(definition.animations).some(animation =>
      animation.steps.some(step => step.expression === selectedExpression),
    )
    if (usedBy) return showToast('Remove this expression from motion beats first')
    delete definition.expressions[selectedExpression]
    selectedExpression = 'neutral'
    commitDefinition({ preview: 'expressions' })
    renderPanel()
    showToast('Expression deleted')
  }
  if (action === 'select-animation') {
    selectedAnimation = actionTarget.dataset.key
    renderPanel()
    mascot.play(selectedAnimation)
  }
  if (action === 'play-selected') mascot.play(selectedAnimation)
  if (action === 'duplicate-animation') {
    const source = definition.animations[selectedAnimation]
    const key = createUniqueKey(definition.animations, `${source.label} copy`, 'motion')
    definition.animations[key] = clone({ ...source, label: `${source.label} copy` })
    selectedAnimation = key
    commitDefinition({ preview: 'motions' })
    renderPanel()
    showToast('Motion duplicated')
  }
  if (action === 'delete-animation') {
    if (Object.keys(definition.animations).length === 1) return
    delete definition.animations[selectedAnimation]
    selectedAnimation = Object.keys(definition.animations)[0]
    commitDefinition({ preview: 'motions' })
    renderPanel()
    showToast('Motion deleted')
  }
  if (action === 'add-step') {
    const steps = definition.animations[selectedAnimation].steps
    const previous = steps.at(-1)
    steps.push({ expression: previous.expression, holdMs: 1800, transitionMs: 620, easing: 'gentle' })
    commitDefinition({ preview: 'motions' })
    renderPanel()
  }
  if (action === 'delete-step') {
    const steps = definition.animations[selectedAnimation].steps
    if (steps.length > 1) steps.splice(Number(actionTarget.dataset.index), 1)
    commitDefinition({ preview: 'motions' })
    renderPanel()
  }
  if (action === 'previous-motion' || action === 'next-motion') {
    const keys = Object.keys(definition.animations)
    const current = keys.indexOf(selectedAnimation)
    const direction = action === 'next-motion' ? 1 : -1
    selectedAnimation = keys[(current + direction + keys.length) % keys.length]
    mascot.play(selectedAnimation)
    if (activeTab === 'motions') renderPanel()
  }
  if (action === 'toggle-play') {
    const state = mascot.getState()
    if (state.done) mascot.play(selectedAnimation)
    else if (state.playing) mascot.pause()
    else mascot.resume()
  }
  if (action === 'copy-code') {
    const code = document.querySelector('.code-sample')?.textContent ?? ''
    navigator.clipboard?.writeText(code)
    showToast('Integration example copied')
  }
  if (action === 'reset') {
    if (!confirm('Reset the mascot, expressions, and motions to the Squidly defaults?')) return
    definition = createDefaultDefinition()
    selectedExpression = 'neutral'
    selectedAnimation = 'idle'
    commitDefinition({ preview: 'motions' })
    renderPanel()
    showToast('Mascot reset')
  }
}

const readInputValue = input => {
  if (input.type === 'range' || input.type === 'number') return Number(input.value)
  return input.value
}

panel.addEventListener('input', event => {
  const input = event.target.closest('[data-scope]')
  if (!input) return
  const value = readInputValue(input)
  const { scope, path } = input.dataset

  if (scope === 'definition') setPath(definition, path, value)
  if (scope === 'appearance') setPath(definition.appearance, path, value)
  if (scope === 'expression') setPath(definition.expressions[selectedExpression].pose, path, value)
  if (scope === 'expression-meta') setPath(definition.expressions[selectedExpression], path, value)
  if (scope === 'animation') setPath(definition.animations[selectedAnimation], path, value)
  if (scope === 'step') {
    setPath(definition.animations[selectedAnimation].steps[Number(input.dataset.index)], path, value)
  }

  const output = input.closest('.field')?.querySelector('.value-output')
  if (output) output.textContent = Number(value).toFixed(Number(input.step) < 1 ? 2 : 0)
  const colorCode = input.closest('.color-control')?.querySelector('code')
  if (colorCode) colorCode.textContent = value
  commitDefinition()
})

panel.addEventListener('change', event => {
  if (event.target.matches('[data-refresh="true"]')) renderPanel()
})

document.addEventListener('click', event => {
  const tab = event.target.closest('[data-tab]')
  if (tab) selectTab(tab.dataset.tab)
  else handleAction(event.target.closest('[data-action]') ?? {})
})

importFile.addEventListener('change', async () => {
  const file = importFile.files?.[0]
  if (!file) return
  try {
    const imported = JSON.parse(await file.text())
    const result = validateDefinition(imported)
    if (!result.ok) throw new Error(result.errors[0])
    definition = imported
    selectedExpression = definition.expressions.neutral ? 'neutral' : Object.keys(definition.expressions)[0]
    selectedAnimation = Object.keys(definition.animations)[0]
    commitDefinition({ preview: activeTab })
    renderPanel()
    showToast('Mascot imported')
  } catch (error) {
    showToast(`Could not import: ${error.message}`)
  } finally {
    importFile.value = ''
  }
})

mascot.subscribe(state => {
  const currentTime = performance.now()
  if (currentTime - lastStatusUpdate < 150) return
  lastStatusUpdate = currentTime
  const animation = definition.animations[state.animationKey]
  if (!animation) return
  const showingExpression = activeTab === 'expressions' && !state.playing
  previewTitle.textContent = showingExpression
    ? definition.expressions[selectedExpression].label
    : animation.label
  motionStatus.textContent = showingExpression
    ? 'Expression preview'
    : `${state.done ? 'Complete' : state.playing ? 'Playing' : 'Paused'} · beat ${state.stepIndex + 1}`
  playIcon.textContent = state.playing ? 'Ⅱ' : '▶'
})

updateStageColor()
document.querySelectorAll('[data-tab]').forEach(button => {
  button.setAttribute('aria-selected', String(button.dataset.tab === activeTab))
})
renderPanel()
if (activeTab === 'expressions') mascot.setExpression(selectedExpression)
