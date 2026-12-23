// frontend/utils/playedCards.ts
// Bookkeeping for cards the local player has thrown but the server has not
// yet removed from the hand. Keeps exactly one visible copy on screen.
export interface ScreenPoint { x: number; y: number }
export interface CardRect extends ScreenPoint { width: number; height: number }

export function cardKey(card: { rank: string; suit: string }): string {
  return `${card.rank}-${card.suit}`;
}

/** Remove hidden keys whose card has left the hand. Returns the same array if unchanged. */
export function pruneHidden(
  hidden: readonly string[],
  hand: readonly { rank: string; suit: string }[],
): string[] {
  const present = new Set(hand.map(cardKey));
  const next = hidden.filter((k) => present.has(k));
  return next.length === hidden.length ? (hidden as string[]) : next;
}

/** Screen-space translation that puts the card centre on the trick target. */
export function playVector(card: CardRect, target: ScreenPoint): { dx: number; dy: number } {
  return {
    dx: target.x - (card.x + card.width / 2),
    dy: target.y - (card.y + card.height / 2),
  };
}
