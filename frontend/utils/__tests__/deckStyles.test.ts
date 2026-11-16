// frontend/utils/__tests__/deckStyles.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECK_STYLES, DECK_STYLE_LABELS, isDeckStyle } from '../deckStyles';
import { parseSettings } from '../settingsStorage';

test('four deck styles, engraved last', () => {
  assert.deepEqual([...DECK_STYLES], ['minimal', 'pips', 'foil', 'engraved']);
  for (const s of DECK_STYLES) assert.ok(DECK_STYLE_LABELS[s]);
});

test('isDeckStyle accepts engraved and rejects unknown', () => {
  assert.equal(isDeckStyle('engraved'), true);
  assert.equal(isDeckStyle('wood'), false);
});

test('settings document accepts engraved', () => {
  assert.equal(parseSettings(JSON.stringify({ deckStyle: 'engraved' })).deckStyle, 'engraved');
});
