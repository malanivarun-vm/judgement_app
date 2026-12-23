// Pure geometry for the oval game table. Opponent seats are placed on an
// ellipse hugging the stage bounds. The bottom of the ellipse (90° in
// screen coordinates, y-down) is reserved for the local player's dock, so
// opponents span the arc from lower-left, over the top, to lower-right.

export interface SeatPos {
  left: number;
  top: number;
}

const ARC_START_DEG = 148; // lower-left
const ARC_END_DEG = 392;   // lower-right (32° past 360)

export function seatSize(count: number, stageW: number): { width: number; height: number; avatar: number } {
  // Narrower seats when the top arc gets crowded (5-6 opponents).
  const width = count >= 5 ? Math.min(104, Math.max(88, Math.floor(stageW / 3.6))) : Math.min(120, Math.max(96, Math.floor(stageW / 3.2)));
  const compact = count >= 6;
  return { width, height: compact ? 68 : 76, avatar: compact ? 18 : 24 };
}

function radii(stageW: number, stageH: number, seatW: number, seatH: number) {
  return {
    rx: Math.max(60, stageW / 2 - seatW / 2 - 2),
    ry: Math.max(60, stageH / 2 - seatH / 2 - 2),
  };
}

export function seatPositions(
  count: number,
  stageW: number,
  stageH: number,
  seatW: number,
  seatH: number,
): SeatPos[] {
  if (count <= 0) return [];
  const cx = stageW / 2;
  const cy = stageH / 2;
  const { rx, ry } = radii(stageW, stageH, seatW, seatH);
  const span = ARC_END_DEG - ARC_START_DEG;

  const positions: SeatPos[] = [];
  for (let i = 0; i < count; i++) {
    const deg = count === 1 ? 270 : ARC_START_DEG + (span * i) / (count - 1);
    const rad = (deg * Math.PI) / 180;
    positions.push({
      left: cx + rx * Math.cos(rad) - seatW / 2,
      top: cy + ry * Math.sin(rad) - seatH / 2,
    });
  }
  return positions;
}

// === LOBBY ===
// The lobby reuses the same ellipse, but seats hold a name and a badge
// instead of a bid and a score, and empty chairs are laid out alongside
// real players so the table reads as "seats still free".

/** Chair size for the lobby. Shrinks once the arc gets crowded. */
export function lobbySeatSize(count: number, stageW: number): { width: number; height: number } {
  const width = count >= 5
    ? Math.min(94, Math.max(74, Math.floor(stageW / 4.1)))
    : Math.min(108, Math.max(84, Math.floor(stageW / 3.5)));
  return { width, height: 74 };
}

/**
 * The local player's chair, at the bottom of the ellipse (90 degrees in
 * screen coordinates). seatPositions deliberately leaves this arc empty.
 */
export function localSeatPosition(
  stageW: number,
  stageH: number,
  seatW: number,
  seatH: number,
): SeatPos {
  const { ry } = radii(stageW, stageH, seatW, seatH);
  return {
    left: stageW / 2 - seatW / 2,
    top: stageH / 2 + ry - seatH / 2,
  };
}

/**
 * Seats around the arc for everyone who is not the local player, plus one
 * chair per free slot up to the room cap. Returns the arc positions and how
 * many of them are occupied, in order, so the caller can pair them with
 * players and render the rest as empty chairs.
 */
export function lobbyArcCount(playerCount: number, maxPlayers: number): number {
  const others = Math.max(0, playerCount - 1);
  const empties = Math.max(0, maxPlayers - Math.max(playerCount, 1));
  return others + empties;
}
