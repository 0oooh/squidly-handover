// The looks Squidly has been drawn in. The game wears `sketch`; art/character.html shows them all.
const palettes = {
  classic: { skin: 'classic', bodyColor: '#d7b2ec', bodyShade: '#d7b2ec', eyeColor: '#32103d' },
  sketch: { skin: 'sketch', tentacleTips: 'pointed', bodyColor: '#ad73e3', bodyShade: '#874fc5', eyeColor: '#302137' },
  // The sketch as first drawn, with short rounded arms. Kept for comparison.
  round: { skin: 'sketch', tentacleTips: 'round', bodyColor: '#ad73e3', bodyShade: '#874fc5', eyeColor: '#302137' },
  tapered: { skin: 'sketch', tentacleTips: 'tapered', bodyColor: '#ad73e3', bodyShade: '#874fc5', eyeColor: '#302137' },
}
export const appearanceForSkin = skin => ({ ...palettes[Object.hasOwn(palettes, skin) ? skin : 'sketch'] })
