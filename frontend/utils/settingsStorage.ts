// frontend/utils/settingsStorage.ts
// Pure settings document logic. AsyncStorage is injected so node:test can
// run this with an in-memory fake.
import { SoundPack, isSoundPack } from './soundPacks';
import { DeckStyle, isDeckStyle } from './deckStyles';

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export type Settings = {
  soundOn: boolean;
  soundPack: SoundPack;
  hapticsOn: boolean;
  deckStyle: DeckStyle;
};

export const SETTINGS_KEY = 'judgement_settings_v1';
export const LEGACY_SOUND_PACK_KEY = 'judgement_sound_pack';

export const DEFAULT_SETTINGS: Settings = {
  soundOn: true,
  soundPack: 'luxury',
  hapticsOn: true,
  deckStyle: 'minimal',
};

export function parseSettings(raw: string | null): Settings {
  if (!raw) return { ...DEFAULT_SETTINGS };
  let obj: unknown;
  try { obj = JSON.parse(raw); } catch { return { ...DEFAULT_SETTINGS }; }
  if (!obj || typeof obj !== 'object') return { ...DEFAULT_SETTINGS };
  const o = obj as Record<string, unknown>;
  return {
    soundOn: typeof o.soundOn === 'boolean' ? o.soundOn : DEFAULT_SETTINGS.soundOn,
    soundPack: isSoundPack(o.soundPack) ? o.soundPack : DEFAULT_SETTINGS.soundPack,
    hapticsOn: typeof o.hapticsOn === 'boolean' ? o.hapticsOn : DEFAULT_SETTINGS.hapticsOn,
    deckStyle: isDeckStyle(o.deckStyle) ? o.deckStyle : DEFAULT_SETTINGS.deckStyle,
  };
}

export async function loadSettings(storage: KeyValueStorage): Promise<Settings> {
  let raw: string | null;
  try {
    raw = await storage.getItem(SETTINGS_KEY);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }

  let legacy: string | null = null;
  try { legacy = await storage.getItem(LEGACY_SOUND_PACK_KEY); } catch { /* non-fatal */ }

  let settings = parseSettings(raw);
  if (raw === null && isSoundPack(legacy)) {
    settings = { ...settings, soundPack: legacy };
  }

  try {
    await storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Keep the legacy key so migration can retry; the in-memory value is valid.
    return settings;
  }

  if (legacy !== null) {
    try { await storage.removeItem(LEGACY_SOUND_PACK_KEY); } catch { /* retry next load */ }
  }
  return settings;
}

export async function saveSettings(storage: KeyValueStorage, settings: Settings): Promise<void> {
  try {
    await storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage failures are non-fatal; the in-memory value still applies this session.
  }
}
