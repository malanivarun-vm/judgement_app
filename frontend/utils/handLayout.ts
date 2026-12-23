// frontend/utils/handLayout.ts
import { CARD_SIZES } from './cardSizes';

export const HAND_GAP = 6;
export const MIN_HAND_SCALE = 0.72;
// Horizontal chrome around the hand grid in game.tsx: tableShell 12+12,
// handDock 8+8, container 12+12. Keep in sync with those paddings.
export const HAND_CHROME = 64;
const MAX_ROWS = 3;
const THREE_ROW_MAX_SCALE = 0.8;

export interface HandLayout { scale: number; rows: number; perRow: number }

/** Smallest row count (1..3) whose cards stay at or above MIN_HAND_SCALE. */
export function handLayout(count: number, availableWidth: number): HandLayout {
  if (count <= 0) return { scale: 1, rows: 1, perRow: 0 };
  const avail = Math.max(160, availableWidth);
  const startRows = count <= 6 ? 1 : 2;
  let last: HandLayout = { scale: MIN_HAND_SCALE, rows: MAX_ROWS, perRow: Math.ceil(count / MAX_ROWS) };
  for (let rows = startRows; rows <= MAX_ROWS; rows++) {
    const perRow = Math.ceil(count / rows);
    // Whole pixels: PlayingCard rounds its width, and a card that rounds up
    // by a fraction pushes the last card of the row onto a new line.
    const fit = Math.floor((avail - (perRow - 1) * HAND_GAP) / perRow);
    // Three rows of full-size cards take the height the table needs.
    const cap = rows === MAX_ROWS ? THREE_ROW_MAX_SCALE : 1;
    const scale = Math.min(cap, fit / CARD_SIZES.hand.width);
    last = { scale, rows, perRow };
    if (scale >= MIN_HAND_SCALE) return last;
  }
  return { ...last, scale: MIN_HAND_SCALE };
}
