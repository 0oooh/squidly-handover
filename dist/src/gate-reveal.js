// Paint-space coordinates: the overlay shares the background's cover crop and
// camera transform, so the door stays registered at every viewport size.
export const attachGateReveal = game => {
  const doc = game.ownerDocument, win = doc.defaultView
  const plate = game.querySelector('.chapter-two-background')
  const source = win.getComputedStyle(plate).backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)?.[1]
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('class', 'gate-reveal')
  svg.setAttribute('viewBox', '0 0 1672 941')
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice')
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = `<defs><clipPath id="gate-opening-mask"><circle cx="1318" cy="343" r="180"/></clipPath></defs>
    <g clip-path="url(#gate-opening-mask)">
      <image class="gate-interior" href="./public/chapter-02-gate-open.webp" width="1672" height="941"/>
      <g class="gate-stone"><g clip-path="url(#gate-opening-mask)"><image width="1672" height="941"/></g></g>
    </g>`
  svg.querySelector('.gate-stone image').setAttribute('href', source)
  plate.append(svg)
}
