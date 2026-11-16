import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seatPositions, seatSize, lobbySeatSize, localSeatPosition, lobbyArcCount } from '../tableLayout';

const overlaps = (a: any, b: any, w: number, h: number) =>
  Math.abs(a.left - b.left) < w && Math.abs(a.top - b.top) < h;

test('returns one position per opponent, 1 through 6', () => {
  for (let n = 1; n <= 6; n++) {
    assert.equal(seatPositions(n, 380, 420, 96, 64).length, n);
  }
});

test('no two seats overlap at 6 opponents on a small phone', () => {
  const { width, height } = seatSize(6, 360);
  const pos = seatPositions(6, 360, 400, width, height);
  for (let i = 0; i < pos.length; i++) {
    for (let j = i + 1; j < pos.length; j++) {
      assert.ok(!overlaps(pos[i], pos[j], width, height), `seats ${i} and ${j} overlap`);
    }
  }
});

test('all seats stay inside the stage', () => {
  const { width, height } = seatSize(6, 360);
  for (const p of seatPositions(6, 360, 400, width, height)) {
    assert.ok(p.left >= -1 && p.left + width <= 361, `left out of bounds: ${p.left}`);
    assert.ok(p.top >= -1 && p.top + height <= 401, `top out of bounds: ${p.top}`);
  }
});

test('single opponent sits top-center', () => {
  const [p] = seatPositions(1, 380, 420, 96, 64);
  assert.ok(Math.abs(p.left + 48 - 190) < 2, 'not horizontally centered');
  assert.ok(p.top < 100, 'not near the top');
});

test('layout is left-right symmetric', () => {
  const pos = seatPositions(4, 380, 420, 96, 64);
  const cx = 190;
  assert.ok(Math.abs((pos[0].left + 48 - cx) + (pos[3].left + 48 - cx)) < 2);
  assert.ok(Math.abs(pos[0].top - pos[3].top) < 2);
});

// === LOBBY SEATING ===

test('lobby arc covers every other player plus every free chair', () => {
  assert.equal(lobbyArcCount(4, 7), 6);  // 3 others + 3 empty
  assert.equal(lobbyArcCount(7, 7), 6);  // full table, no empties
  assert.equal(lobbyArcCount(1, 7), 6);  // alone, 6 chairs to fill
});

test('lobby arc never goes negative or exceeds the cap', () => {
  assert.equal(lobbyArcCount(0, 7), 6);
  assert.equal(lobbyArcCount(9, 7), 8); // over-full rooms still seat everyone
  assert.ok(lobbyArcCount(3, 7) >= 0);
});

test('lobby chairs shrink once the arc is crowded', () => {
  assert.ok(lobbySeatSize(6, 360).width < lobbySeatSize(3, 360).width);
});

test('local chair sits bottom-center and clears the arc seats', () => {
  const { width, height } = lobbySeatSize(6, 360);
  const local = localSeatPosition(360, 400, width, height);
  assert.ok(Math.abs(local.left + width / 2 - 180) < 2, 'not horizontally centered');
  for (const p of seatPositions(6, 360, 400, width, height)) {
    assert.ok(!overlaps(local, p, width, height), 'local chair overlaps an arc seat');
  }
});

test('local chair stays inside the stage', () => {
  const { width, height } = lobbySeatSize(6, 360);
  const local = localSeatPosition(360, 400, width, height);
  assert.ok(local.left >= -1 && local.left + width <= 361);
  assert.ok(local.top >= -1 && local.top + height <= 401);
});
test('seat avatar shrinks at six or more opponents', () => {
  assert.equal(seatSize(5, 360).avatar, 24);
  assert.equal(seatSize(6, 360).avatar, 18);
});

test('seat height leaves room for a name line', () => {
  assert.equal(seatSize(4, 360).height, 76);
});

test('compact seats are shorter so six seats fit a short stage', () => {
  assert.equal(seatSize(6, 360).height, 68);
});

