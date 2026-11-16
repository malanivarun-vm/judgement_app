// frontend/utils/suits.ts
// Pure suit tokens. ︎ = VARIATION SELECTOR-15: forces text presentation so
// OEM emoji fonts don't substitute coloured glyphs.
export const SUIT_SYMBOLS: Record<string, string> = {
  hearts: '♥︎',
  diamonds: '♦︎',
  spades: '♠︎',
  clubs: '♣︎',
};

const SUIT_NAMES: Record<string, string> = {
  hearts: 'Hearts',
  diamonds: 'Diamonds',
  spades: 'Spades',
  clubs: 'Clubs',
};

export function trumpLabel(suit: string | null): string {
  if (!suit || !SUIT_SYMBOLS[suit]) return '—';
  return `${SUIT_SYMBOLS[suit]} ${SUIT_NAMES[suit]}`;
}
