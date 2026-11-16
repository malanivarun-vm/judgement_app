// frontend/utils/__tests__/collectTarget.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectTarget } from '../collectTarget';
import { seatPositions, seatSize } from '../tableLayout';

test('local winner collects downward to the hand', () => {
  const t = collectTarget({ winnerRelative: 0, opponentSeat: null, seatW: 96, seatH: 76, stageW: 360, stageH: 400 });
  assert.equal(t.dx, 0);
  assert.ok(t.dy > 200);
});

test('every opponent seat gets a vector that points at that seat', () => {
  const stageW = 360, stageH = 400;
  const { width, height } = seatSize(6, stageW);
  const pos = seatPositions(6, stageW, stageH, width, height);
  pos.forEach((p, i) => {
    const t = collectTarget({ winnerRelative: i + 1, opponentSeat: p, seatW: width, seatH: height, stageW, stageH });
    const seatCx = p.left + width / 2 - stageW / 2;
    const seatCy = p.top + height / 2 - stageH / 2;
    assert.ok(Math.abs(t.dx - seatCx) < 1, `seat ${i} dx`);
    assert.ok(Math.abs(t.dy - seatCy) < 1, `seat ${i} dy`);
  });
});

test('missing seat data falls back to a left or right sweep', () => {
  const left = collectTarget({ winnerRelative: 1, opponentSeat: null, seatW: 96, seatH: 76, stageW: 360, stageH: 400 });
  const right = collectTarget({ winnerRelative: 5, opponentSeat: null, seatW: 96, seatH: 76, stageW: 360, stageH: 400 });
  assert.ok(left.dx < 0 && left.dy < 0);
  assert.ok(right.dx > 0 && right.dy < 0);
});
