// frontend/utils/__tests__/playedCards.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardKey, playVector, pruneHidden } from '../playedCards';

test('cardKey is rank-suit', () => {
  assert.equal(cardKey({ rank: '10', suit: 'hearts' }), '10-hearts');
});

test('pruneHidden drops keys no longer in the hand', () => {
  const hand = [{ rank: 'A', suit: 'spades' }, { rank: '3', suit: 'clubs' }];
  assert.deepEqual(pruneHidden(['A-spades', 'K-hearts'], hand), ['A-spades']);
});

test('pruneHidden returns the same array when nothing changes', () => {
  const hidden = ['A-spades'];
  const hand = [{ rank: 'A', suit: 'spades' }];
  assert.equal(pruneHidden(hidden, hand), hidden);
});

test('playVector moves the card centre to the measured trick target', () => {
  assert.deepEqual(
    playVector({ x: 20, y: 600, width: 52, height: 74 }, { x: 180, y: 280 }),
    { dx: 134, dy: -357 },
  );
});

test('playVector includes horizontal travel for cards away from the trick slot', () => {
  const left = playVector({ x: 10, y: 600, width: 52, height: 74 }, { x: 180, y: 280 });
  const right = playVector({ x: 300, y: 600, width: 52, height: 74 }, { x: 180, y: 280 });
  assert.ok(left.dx > 0);
  assert.ok(right.dx < 0);
});
