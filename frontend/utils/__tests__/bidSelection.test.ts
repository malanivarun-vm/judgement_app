// frontend/utils/__tests__/bidSelection.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstLegalBid, reconcileBid } from '../bidSelection';

test('firstLegalBid returns 0 when nothing is restricted', () => {
  assert.equal(firstLegalBid(5, []), 0);
});

test('firstLegalBid skips restricted values from the bottom', () => {
  assert.equal(firstLegalBid(5, [0]), 1);
  assert.equal(firstLegalBid(5, [0, 1]), 2);
});

test('firstLegalBid falls back to 0 when every value is restricted', () => {
  assert.equal(firstLegalBid(1, [0, 1]), 0);
});

test('reconcileBid keeps a legal draft when restrictions are replaced with an equal array', () => {
  assert.equal(reconcileBid(1, 5, [3]), 1);
  assert.equal(reconcileBid(1, 5, [3]), 1);
});

test('reconcileBid moves the draft to the first legal value when it becomes illegal', () => {
  assert.equal(reconcileBid(1, 5, [1]), 0);
  assert.equal(reconcileBid(0, 5, [0, 1]), 2);
});

test('reconcileBid clamps a draft above the card count', () => {
  assert.equal(reconcileBid(7, 5, []), 0);
});
