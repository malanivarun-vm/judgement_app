// frontend/utils/__tests__/settingsStorage.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS, SETTINGS_KEY, LEGACY_SOUND_PACK_KEY,
  parseSettings, loadSettings, saveSettings, KeyValueStorage,
} from '../settingsStorage';

function memoryStorage(seed: Record<string, string> = {}): KeyValueStorage & { data: Record<string, string> } {
  const data = { ...seed };
  return {
    data,
    getItem: async (k) => (k in data ? data[k] : null),
    setItem: async (k, v) => { data[k] = v; },
    removeItem: async (k) => { delete data[k]; },
  };
}

test('defaults', () => {
  assert.deepEqual(DEFAULT_SETTINGS, { soundOn: true, soundPack: 'luxury', hapticsOn: true, deckStyle: 'minimal' });
});

test('parseSettings returns defaults for null, garbage and non-objects', () => {
  assert.deepEqual(parseSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(parseSettings('{not json'), DEFAULT_SETTINGS);
  assert.deepEqual(parseSettings('42'), DEFAULT_SETTINGS);
});

test('parseSettings keeps valid fields and replaces invalid ones per field', () => {
  const s = parseSettings(JSON.stringify({ soundOn: false, soundPack: 'bogus', hapticsOn: 'yes', deckStyle: 'foil', extra: 1 }));
  assert.deepEqual(s, { soundOn: false, soundPack: 'luxury', hapticsOn: true, deckStyle: 'foil' });
});

test('loadSettings on a fresh install writes defaults and returns them', async () => {
  const st = memoryStorage();
  const s = await loadSettings(st);
  assert.deepEqual(s, DEFAULT_SETTINGS);
  assert.deepEqual(JSON.parse(st.data[SETTINGS_KEY]), DEFAULT_SETTINGS);
});

test('loadSettings migrates the legacy sound pack key and deletes it', async () => {
  const st = memoryStorage({ [LEGACY_SOUND_PACK_KEY]: 'chaotic' });
  const s = await loadSettings(st);
  assert.equal(s.soundPack, 'chaotic');
  assert.equal(LEGACY_SOUND_PACK_KEY in st.data, false);
  assert.equal(JSON.parse(st.data[SETTINGS_KEY]).soundPack, 'chaotic');
});

test('loadSettings prefers the new document over a lingering legacy key', async () => {
  const st = memoryStorage({
    [SETTINGS_KEY]: JSON.stringify({ ...DEFAULT_SETTINGS, soundPack: 'indian' }),
    [LEGACY_SOUND_PACK_KEY]: 'chaotic',
  });
  const s = await loadSettings(st);
  assert.equal(s.soundPack, 'indian');
  assert.equal(LEGACY_SOUND_PACK_KEY in st.data, false);
});

test('loadSettings ignores an invalid legacy value', async () => {
  const st = memoryStorage({ [LEGACY_SOUND_PACK_KEY]: 'nope' });
  const s = await loadSettings(st);
  assert.equal(s.soundPack, 'luxury');
});

test('migration keeps the legacy key when writing the new document fails', async () => {
  const st = memoryStorage({ [LEGACY_SOUND_PACK_KEY]: 'chaotic' });
  st.setItem = async () => { throw new Error('disk full'); };
  const s = await loadSettings(st);
  assert.equal(s.soundPack, 'chaotic');
  assert.equal(st.data[LEGACY_SOUND_PACK_KEY], 'chaotic');
});

test('migration returns the migrated value when legacy cleanup fails', async () => {
  const st = memoryStorage({ [LEGACY_SOUND_PACK_KEY]: 'chaotic' });
  st.removeItem = async () => { throw new Error('cleanup failed'); };
  const s = await loadSettings(st);
  assert.equal(s.soundPack, 'chaotic');
  assert.equal(JSON.parse(st.data[SETTINGS_KEY]).soundPack, 'chaotic');
  assert.equal(st.data[LEGACY_SOUND_PACK_KEY], 'chaotic');
});

test('loadSettings swallows storage failures and returns defaults', async () => {
  const broken: KeyValueStorage = {
    getItem: async () => { throw new Error('boom'); },
    setItem: async () => { throw new Error('boom'); },
    removeItem: async () => { throw new Error('boom'); },
  };
  assert.deepEqual(await loadSettings(broken), DEFAULT_SETTINGS);
});

test('saveSettings writes the document and swallows failures', async () => {
  const st = memoryStorage();
  await saveSettings(st, { ...DEFAULT_SETTINGS, hapticsOn: false });
  assert.equal(JSON.parse(st.data[SETTINGS_KEY]).hapticsOn, false);
  const broken: KeyValueStorage = { ...st, setItem: async () => { throw new Error('boom'); } };
  await saveSettings(broken, DEFAULT_SETTINGS); // must not throw
});
