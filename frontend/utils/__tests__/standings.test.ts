// frontend/utils/__tests__/standings.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankPlayers, winnerLine } from '../standings';

const p = (name: string, total_score: number) => ({ name, total_score });

test('unique winner gets rank 1 alone', () => {
  const r = rankPlayers([p('A', 10), p('B', 30), p('C', 20)]);
  assert.deepEqual(r.map((x) => [x.player.name, x.rank, x.tied]), [
    ['B', 1, false], ['C', 2, false], ['A', 3, false],
  ]);
});

test('two-way tie for first shares rank 1 and the next rank is 3', () => {
  const r = rankPlayers([p('A', 25), p('B', 25), p('C', 5)]);
  assert.deepEqual(r.map((x) => [x.player.name, x.rank, x.tied]), [
    ['A', 1, true], ['B', 1, true], ['C', 3, false],
  ]);
});

test('tie below first keeps a single winner', () => {
  const r = rankPlayers([p('A', 40), p('B', 25), p('C', 25), p('D', 1)]);
  assert.deepEqual(r.map((x) => [x.player.name, x.rank, x.tied]), [
    ['A', 1, false], ['B', 2, true], ['C', 2, true], ['D', 4, false],
  ]);
});

test('sort is stable for equal scores', () => {
  const r = rankPlayers([p('Z', 5), p('Y', 5), p('X', 5)]);
  assert.deepEqual(r.map((x) => x.player.name), ['Z', 'Y', 'X']);
});

test('winnerLine names one champion', () => {
  assert.equal(winnerLine([p('Priya', 30), p('Nikhil', 20)]), 'Priya runs the table');
});

test('winnerLine lists shared winners', () => {
  assert.equal(winnerLine([p('Priya', 30), p('Nikhil', 30), p('Amma', 4)]), 'Priya and Nikhil share the table');
  assert.equal(
    winnerLine([p('A', 9), p('B', 9), p('C', 9)]),
    'A, B and C share the table',
  );
});

test('winnerLine handles an empty list', () => {
  assert.equal(winnerLine([]), '');
});
