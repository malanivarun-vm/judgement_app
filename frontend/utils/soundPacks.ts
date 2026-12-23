// frontend/utils/soundPacks.ts
export type SoundPack = 'luxury' | 'indian' | 'minimal' | 'chaotic';
export const SOUND_PACK_KEYS: readonly SoundPack[] = ['luxury', 'indian', 'minimal', 'chaotic'];
export const SOUND_PACKS: { key: SoundPack; label: string; icon: string }[] = [
  { key: 'luxury', label: 'Luxury', icon: '♛' },
  { key: 'indian', label: 'Game Night', icon: '🪘' },
  { key: 'minimal', label: 'Minimal', icon: '◌' },
  { key: 'chaotic', label: 'Chaotic', icon: '⚡' },
];
export function isSoundPack(x: unknown): x is SoundPack {
  return typeof x === 'string' && (SOUND_PACK_KEYS as readonly string[]).includes(x);
}
