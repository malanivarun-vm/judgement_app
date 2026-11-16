// frontend/utils/bidSelection.ts
// Pure helpers for the prediction picker. No React Native imports so the
// node:test suite can load this file.

export function firstLegalBid(cardsThisRound: number, restricted: readonly number[]): number {
  const blocked = new Set(restricted);
  for (let b = 0; b <= cardsThisRound; b++) {
    if (!blocked.has(b)) return b;
  }
  return 0;
}

/** Keep `current` if it is still legal, otherwise move to the first legal value. */
export function reconcileBid(
  current: number,
  cardsThisRound: number,
  restricted: readonly number[],
): number {
  const inRange = current >= 0 && current <= cardsThisRound;
  if (inRange && !restricted.includes(current)) return current;
  return firstLegalBid(cardsThisRound, restricted);
}
