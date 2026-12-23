// frontend/utils/__tests__/handLayout.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handLayout, HAND_GAP, MIN_HAND_SCALE, HAND_CHROME } from '../handLayout';
import { CARD_SIZES } from '../cardSizes';

const widths = [320, 360, 390];
const counts = [7, 13, 17];

test('scale never drops below the floor and rows never exceed 3', () => {
  for (const w of widths) {
    for (const n of counts) {
      const r = handLayout(n, w - HAND_CHROME);
      assert.ok(r.scale >= MIN_HAND_SCALE, `${n} cards at ${w}: scale ${r.scale}`);
      assert.ok(r.rows <= 3, `${n} cards at ${w}: rows ${r.rows}`);
      assert.ok(r.scale <= 1);
    }
  }
});

test('every row fits inside the available width', () => {
  for (const w of widths) {
    for (const n of counts) {
      const r = handLayout(n, w - HAND_CHROME);
      const rowWidth = r.perRow * CARD_SIZES.hand.width * r.scale + (r.perRow - 1) * HAND_GAP;
      assert.ok(rowWidth <= w - HAND_CHROME + 0.5, `${n} at ${w}: row ${rowWidth}`);
    }
  }
});

test('six or fewer cards stay on one row', () => {
  assert.equal(handLayout(6, 360 - HAND_CHROME).rows, 1);
  assert.equal(handLayout(7, 360 - HAND_CHROME).rows, 2);
});

test('rows grow only when the floor demands it', () => {
  assert.equal(handLayout(17, 320 - HAND_CHROME).rows, 3);
  assert.equal(handLayout(17, 390 - HAND_CHROME).rows, 3);
  assert.equal(handLayout(13, 320 - HAND_CHROME).rows, 3);
  assert.equal(handLayout(13, 390 - HAND_CHROME).rows, 2);
  assert.equal(handLayout(7, 320 - HAND_CHROME).rows, 2);
});

test('an empty hand returns a neutral layout', () => {
  assert.deepEqual(handLayout(0, 300), { scale: 1, rows: 1, perRow: 0 });
});

test('the bidding preview fits 17 cards at the supported phone widths without breaking the floor', () => {
  for (const w of widths) {
    // Modal overlay is 16px per side; the sheet is 16px per side.
    const available = Math.min(w - 32, 380) - 32;
    const r = handLayout(17, available);
    const rowWidth = r.perRow * CARD_SIZES.hand.width * r.scale + (r.perRow - 1) * HAND_GAP;
    assert.ok(r.scale >= MIN_HAND_SCALE, `${w}: scale ${r.scale}`);
    assert.ok(r.rows <= 3, `${w}: rows ${r.rows}`);
    assert.ok(rowWidth <= available + 0.5, `${w}: row ${rowWidth}, available ${available}`);
  }
});

test('rendered card widths (rounded to whole pixels) still fit the row', () => {
  for (const w of [320, 360, 390, 430]) {
    for (const n of [7, 10, 13, 17]) {
      for (const available of [w - HAND_CHROME, Math.min(w - 32, 380) - 32]) {
        const r = handLayout(n, available);
        const cardW = Math.round(CARD_SIZES.hand.width * r.scale);
        const rowWidth = r.perRow * cardW + (r.perRow - 1) * HAND_GAP;
        assert.ok(rowWidth <= available, `${n} cards, ${available}px: row ${rowWidth}`);
      }
    }
  }
});

test('three-row hands cap the card scale so the hand does not crowd the table', () => {
  const r = handLayout(13, 360 - HAND_CHROME);
  assert.equal(r.rows, 3);
  assert.ok(r.scale <= 0.8, `scale ${r.scale}`);
  assert.ok(r.scale >= MIN_HAND_SCALE);
});
