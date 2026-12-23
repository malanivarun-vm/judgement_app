// frontend/utils/deckStyles.ts
// Card FACE styles. Backs are unchanged.
export type DeckStyle = 'minimal' | 'pips' | 'foil' | 'engraved';
export const DECK_STYLES: readonly DeckStyle[] = ['minimal', 'pips', 'foil', 'engraved'];
export const DECK_STYLE_LABELS: Record<DeckStyle, string> = {
  minimal: 'Minimal',
  pips: 'Classic pips',
  foil: 'Gold foil',
  engraved: 'Engraved',
};
export function isDeckStyle(x: unknown): x is DeckStyle {
  return typeof x === 'string' && (DECK_STYLES as readonly string[]).includes(x);
}
