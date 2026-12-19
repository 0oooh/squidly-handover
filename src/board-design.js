export const BOARD_DESIGN_KEY = 'squidly-guide-me-home-board-design-v1'
const designs = ['glass', 'map', 'scroll']
const availableStorage = () => { try { return globalThis.localStorage } catch { return null } }
export const readBoardDesign = (storage = availableStorage()) => {
  try { return designs.find(design => design === storage?.getItem(BOARD_DESIGN_KEY)) ?? 'glass' } catch { return 'glass' }
}

// Attach once after the menu and board mount. Change only the surface; never
// rebuild the cards or reset the message, scroll position or gameplay state.
export const attachBoardDesign = (board, panel, storage = availableStorage()) => {
  const inputs = [...panel.querySelectorAll('input[name="board-design"]')]
  let current = readBoardDesign(storage)
  const render = () => {
    board.dataset.design = current
    for (const input of inputs) input.checked = input.value === current
  }
  const set = design => {
    if (!designs.includes(design) || design === current) return current
    current = design
    render()
    try { storage?.setItem(BOARD_DESIGN_KEY, current) } catch { /* Keep the session preference. */ }
    return current
  }
  for (const input of inputs) input.addEventListener('change', () => { if (input.checked) set(input.value) })
  render()
  return { get value() { return current }, set }
}
