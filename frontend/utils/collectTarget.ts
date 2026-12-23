// frontend/utils/collectTarget.ts
// Where a finished trick flies when it is collected: the winner's seat.
export interface CollectArgs {
  winnerRelative: number;   // 0 = local player, 1..n-1 = opponents clockwise
  opponentSeat: { left: number; top: number } | null;
  seatW: number;
  seatH: number;
  stageW: number;
  stageH: number;
}

export function collectTarget(a: CollectArgs): { dx: number; dy: number } {
  if (a.winnerRelative === 0) return { dx: 0, dy: a.stageH / 2 + 60 };
  if (a.opponentSeat) {
    return {
      dx: a.opponentSeat.left + a.seatW / 2 - a.stageW / 2,
      dy: a.opponentSeat.top + a.seatH / 2 - a.stageH / 2,
    };
  }
  // Fallback before the stage has measured: sweep left or right and up.
  const leftSide = a.winnerRelative <= 3;
  return { dx: leftSide ? -145 : 145, dy: -115 };
}
