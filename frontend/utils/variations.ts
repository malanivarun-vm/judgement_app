export const VARIATIONS = [
  { key: 'v1',   name: 'Classic',          desc: 'Decreasing cards each session' },
  { key: 'v1.1', name: 'Fixed Sessions',   desc: 'Same cards every session' },
  { key: 'v2',   name: 'Trump Call',       desc: 'Call trump after half the deal' },
  { key: 'v3',   name: 'Prediction First', desc: 'Highest prediction picks trump' },
] as const;

export type VariationKey = typeof VARIATIONS[number]['key'];

export const SCORE_ROWS = [
  { label: 'Exact prediction',           value: '+prediction × 10 pts', positive: true  },
  { label: 'Miss prediction',            value: '−prediction × 10 pts', positive: false },
  { label: 'Zero prediction, 0 rounds',  value: '+25 pts',              positive: true  },
  { label: 'Zero prediction, any rounds',value: '−25 pts',              positive: false },
];

export const HAS_SEEN_HOW_TO_PLAY_KEY = 'hasSeenHowToPlay';

/**
 * Presentation detail for the full-screen mode picker. Kept beside
 * VARIATIONS so a new mode can't be added with a name but no story.
 * The ︎ selector matches SUIT_SYMBOLS: it stops OEM emoji fonts from
 * substituting colour glyphs for the suit characters.
 */
export interface ModeDetail {
  suit: string;
  eyebrow: string;
  tagline: string;
  facts: string[];
  /** Cards-per-round and round-count steppers belong to this mode. */
  needsConfig: boolean;
  /** Bar heights in the picker scene, as a fraction of full height. */
  shape: number[];
  /** What that bar row is showing. Without this it is decoration. */
  shapeLabel: string;
}

export const MODE_DETAIL: Record<string, ModeDetail> = {
  'v1': {
    suit: '♠︎',
    eyebrow: 'MODE ONE · THE ORIGINAL',
    tagline: 'The hand shrinks every round. Late rounds are won on nerve, not cards.',
    facts: ['Cards drop each round', 'Trump rotates', 'No setup'],
    needsConfig: false,
    shape: [1, 0.85, 0.7, 0.56, 0.42, 0.3, 0.18],
    shapeLabel: '7 CARDS DOWN TO 1',
  },
  'v1.1': {
    suit: '♦︎',
    eyebrow: 'MODE TWO · YOU SET THE LENGTH',
    tagline: 'Same hand size every round. You decide how long the night runs.',
    facts: ['Fixed hand size', 'Trump rotates', 'You pick the length'],
    needsConfig: true,
    shape: [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8],
    shapeLabel: 'SAME HAND, EVERY ROUND',
  },
  'v2': {
    suit: '♥︎',
    eyebrow: 'MODE THREE · CALL IT EARLY',
    tagline: 'Trump is called on half a hand. You commit before you know what is coming.',
    facts: ['Dealt in two batches', 'Left of dealer calls', 'Blind draw allowed'],
    needsConfig: false,
    shape: [0.5, 1, 0.5, 1, 0.5, 1, 0.5],
    shapeLabel: 'HALF DEALT, THEN THE REST',
  },
  'v3': {
    suit: '♣︎',
    eyebrow: 'MODE FOUR · BID, THEN CHOOSE',
    tagline: 'Everyone predicts first. The boldest prediction earns the right to set trump.',
    facts: ['Predict on a full hand', 'Highest bid picks trump', 'You pick the length'],
    needsConfig: true,
    shape: [0.3, 0.45, 0.6, 0.78, 0.9, 1, 0.68],
    shapeLabel: 'PREDICTIONS, HIGHEST WINS TRUMP',
  },
};

export function modeDetail(key: string): ModeDetail {
  return MODE_DETAIL[key] ?? MODE_DETAIL['v1'];
}
