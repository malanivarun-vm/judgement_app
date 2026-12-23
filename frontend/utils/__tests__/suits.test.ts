// frontend/utils/__tests__/suits.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SUIT_SYMBOLS, trumpLabel } from '../suits';

test('trumpLabel joins the symbol and a capitalised name', () => {
  assert.equal(trumpLabel('hearts'), `${SUIT_SYMBOLS.hearts} Hearts`);
  assert.equal(trumpLabel('spades'), `${SUIT_SYMBOLS.spades} Spades`);
});

test('trumpLabel returns a dash for no trump', () => {
  assert.equal(trumpLabel(null), '—');
  assert.equal(trumpLabel(''), '—');
});

test('trumpLabel never exceeds 12 UTF-16 units (symbol + selector + space + "Diamonds")', () => {
  for (const s of ['hearts', 'diamonds', 'spades', 'clubs']) {
    assert.ok(trumpLabel(s).length <= 12, trumpLabel(s));
  }
});
