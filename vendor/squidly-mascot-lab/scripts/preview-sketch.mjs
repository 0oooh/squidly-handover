import { writeFile } from 'node:fs/promises'
import { createDefaultDefinition } from '../src/model.js'
import { createMascotSvg } from '../src/renderer.js'
import { svgDocument } from '../tests/svg-document.js'

const definition = createDefaultDefinition()
Object.assign(definition.appearance, { renderMode: 'rigged-2d', skin: 'sketch', bodyColor: '#ad73e3', bodyShade: '#874fc5', eyeColor: '#302137' })
const poses = ['neutral', 'curious', 'joyful', 'sad', 'surprised', 'proud']
const cells = poses.map((key, i) => {
  const { svg } = createMascotSvg(svgDocument, definition.appearance, definition.expressions[key].pose)
  svg.setAttribute('x', (i % 3) * 400); svg.setAttribute('y', Math.floor(i / 3) * 420)
  svg.setAttribute('width', 400); svg.setAttribute('height', 400)
  return `${svg}<text x="${(i % 3) * 400 + 200}" y="${Math.floor(i / 3) * 420 + 400}" fill="#ece4fa" font-family="sans-serif" text-anchor="middle" font-size="19">${key}</text>`
})
await writeFile(process.argv[2] || '/tmp/squidly-sketch-preview.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="840" viewBox="0 0 1200 840"><rect width="1200" height="840" fill="#0b2942"/>${cells.join('')}</svg>`)
