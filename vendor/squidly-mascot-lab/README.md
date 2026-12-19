# Squidly Mascot Lab

An original, dependency-free browser studio for designing, animating, and exporting the Squidly
mascot. The editor and runtime are implemented with browser-standard HTML, CSS, SVG, and JavaScript.

## What it includes

- Squidly-specific body, eye, and tentacle controls
- Live `Projected 3D` / `Rigged 2D` renderer toggle
- Reusable expression poses
- Editable motion sequences with holds and soft transitions
- Layered ambient drift, emotion-aware blinking, and restrained tentacle follow-through
- Local autosave
- `.squidly-mascot.json` import/export
- SVG snapshot export
- A small imperative runtime for use in games

## Run locally

```bash
npm run dev
```

Open `http://127.0.0.1:4174`.

## Verify

```bash
npm test
npm run check
```

## Runtime API

```js
import { createMascot } from './src/runtime.js'

const mascot = createMascot('#mascot', {
  definition,
  animation: 'idle',
})

mascot.play('thinking')
mascot.setExpression('curious')
mascot.pause()
mascot.resume()
mascot.destroy()
```

For the lightweight game renderer, set the mode on the same mascot definition. Expressions and
motion sequences are shared between both renderers.

```js
definition.appearance.renderMode = 'rigged-2d'
mascot.setDefinition(definition)
```

## Ownership boundary

This is an independent implementation. It does not import, link to, or reuse the AGPL reference
repository, its schema, presets, source, assets, generated output, or runtime packages.
