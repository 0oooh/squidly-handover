const groups = [
  ['01-story', '#start-button, #continue-button, #skip-button, #read-dialogue, #read-instructions, #sound-start, #replay-button'],
  ['02-words', '.aac-cell'],
  ['03-message', '.message-slot button, .message-tools button'],
  ['04-game', '.minigame button, .minigame-stage button'],
  ['05-navigation', '#chapter-goals-toggle, #journey-map-toggle, #game-menu-toggle'],
  ['06-map', '#journey-map button'],
  ['07-menu', '.game-menu-panel button'],
]

export const attachAccess = (api, doc) => {
  api.setGridSize(12, 14)
  doc.documentElement.classList.add('in-session')
  const style = doc.createElement('link')
  style.rel = 'stylesheet'
  style.href = './src/session-access.css'
  doc.head.append(style)

  const wrap = button => {
    if (!button.isConnected || button.parentElement.localName === 'access-button') return
    const group = groups.find(([, selectors]) => button.matches(selectors))
    if (!group || button.matches('.drag-ghost') || button.closest('.journey-context-ghost')) return
    const box = doc.createElement('access-button')
    box.setAttribute('access-group', group[0])
    box.setAttribute('access-order', [...doc.querySelectorAll(group[1])].indexOf(button) + 1)
    if (button.matches('.pipe-tile, .pairs-card')) {
      box.style.gridArea = button.style.gridArea || button.style.getPropertyValue('--row') + ' / ' + button.style.getPropertyValue('--column')
    }
    if (button.matches('.journey-chapter')) {
      box.style.left = button.style.left
      box.style.top = button.style.top
    }
    box.addEventListener('access-click', event => {
      if (event.clickMode === 'click' || button.disabled || button.closest('[hidden], [inert], [aria-disabled="true"]')) return
      if (button.getClientRects().length) button.click()
    })
    const focused = button === doc.activeElement
    button.replaceWith(box)
    box.append(button)
    if (focused) button.focus({ preventScroll: true })
  }
  const scan = node => {
    if (node.nodeType !== 1 || !node.isConnected || node.localName === 'access-button') return
    if (node.localName === 'button') wrap(node)
    else node.querySelectorAll('button').forEach(wrap)
  }
  // Defer until the menu has moved Restart into its final position.
  doc.defaultView.addEventListener('DOMContentLoaded', () => {
    scan(doc.body)
    new doc.defaultView.MutationObserver(records => {
      for (const { addedNodes } of records) addedNodes.forEach(scan)
    }).observe(doc.body, { childList: true, subtree: true })
  }, { once: true })
}
