// Enter or Space, pressed once while no control has the focus to answer it: free to mean "go on".
export const isFreePress = event =>
  (event.key === 'Enter' || event.key === ' ') && !event.repeat && !event.defaultPrevented &&
  !event.metaKey && !event.ctrlKey && !event.altKey &&
  !event.target.closest?.('button, a, input, select, textarea, summary, [role="button"]')

// Keep keyboard navigation attached to the game when its cards are rebuilt.
// Pointer input still uses the original click/drag behaviour, without focus jumps.
export const createGameFocus = ({ game, grid, messageSlots, doButton }) => {
  const doc = game.ownerDocument
  let keyboard = false
  doc.addEventListener('keydown', event => {
    // One deliberate press per message step, even when Enter is held on a switch.
    if (event.key === 'Enter' && event.repeat &&
      event.target.matches('#message-hud button, #continue-button, #skip-button')) event.preventDefault()
    if (!event.metaKey && !event.ctrlKey && !event.altKey &&
      ['Tab', 'Enter', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) keyboard = true
  }, true)
  doc.addEventListener('pointerdown', () => { keyboard = false }, true)

  const move = target => {
    if (!keyboard || doc.hidden || !doc.hasFocus() || game.inert ||
      doc.querySelector('dialog[open], #game-menu-panel:not([hidden])')) return
    if (target && !target.disabled && !target.closest('[hidden], [inert]')) target.focus({ preventScroll: true })
  }

  const preserveCards = () => {
    const active = doc.activeElement
    const gridButtons = [...grid.querySelectorAll('button')]
    const gridIndex = gridButtons.indexOf(active)
    const slotCard = messageSlots.contains(active) ? active.dataset.cardId : null
    return () => {
      if (gridIndex >= 0) {
        if (!doButton.disabled) { move(doButton); return }
        const buttons = [...grid.querySelectorAll('button')]
        // Stay at the same position when possible, otherwise take the next available card.
        const ordered = [...buttons.slice(gridIndex), ...buttons.slice(0, gridIndex)]
        move(ordered.find(button => !button.disabled))
      } else if (slotCard) {
        // A removed word is available in the grid again, ready to change the message.
        move([...grid.querySelectorAll('button')].find(button => button.dataset.cardId === slotCard))
      }
    }
  }

  return { move, preserveCards }
}
