export const CHARACTER_SKIN_KEY = 'squidly-guide-me-home-character-skin-v1'
const palettes = {
  classic: { skin: 'classic', bodyColor: '#d7b2ec', bodyShade: '#d7b2ec', eyeColor: '#32103d' },
  sketch: { skin: 'sketch', tentacleTips: 'pointed', bodyColor: '#ad73e3', bodyShade: '#874fc5', eyeColor: '#302137' },
  // The sketch as first drawn, with short rounded arms. Kept for comparison.
  round: { skin: 'sketch', tentacleTips: 'round', bodyColor: '#ad73e3', bodyShade: '#874fc5', eyeColor: '#302137' },
  tapered: { skin: 'sketch', tentacleTips: 'tapered', bodyColor: '#ad73e3', bodyShade: '#874fc5', eyeColor: '#302137' },
}
const skinOrDefault = skin => Object.hasOwn(palettes, skin) ? skin : 'sketch'
const availableStorage = () => { try { return globalThis.localStorage } catch { return null } }
export const appearanceForSkin = skin => ({ ...palettes[skinOrDefault(skin)] })
export const readCharacterSkin = (storage = availableStorage()) => {
  try { return skinOrDefault(storage?.getItem(CHARACTER_SKIN_KEY)) } catch { return 'sketch' }
}
export const createCharacterSkinControl = (mascot, initial, storage = availableStorage()) => {
  let current = initial
  return {
    get value() { return current },
    set(skin) {
      if (!Object.hasOwn(palettes, skin) || skin === current) return current
      // Appearance-only: never reset the motion controller or gameplay state.
      mascot.setAppearance(appearanceForSkin(skin))
      current = skin
      try { storage?.setItem(CHARACTER_SKIN_KEY, skin) } catch { /* Still switch for this session. */ }
      return current
    },
  }
}
