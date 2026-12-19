// Minimal SVG DOM for renderer tests and the offline vector contact sheet.
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
export const svgDocument = {
  createElementNS(namespace, tag) {
    return {
      tag, attributes: {}, children: [],
      setAttribute(key, value) { this.attributes[key] = String(value) },
      getAttribute(key) { return this.attributes[key] },
      append(...children) { this.children.push(...children) },
      remove() {},
      classList: { add() {} },
      toString() {
        return `<${this.tag} ${Object.entries(this.attributes).map(([key, value]) => `${key}="${escape(value)}"`).join(' ')}>${this.children.join('')}</${this.tag}>`
      },
    }
  },
}
