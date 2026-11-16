import { Platform } from 'react-native';
import { CORE_COLORS } from './colorTokens';
import type { DeckStyle as _DeckStyle } from './deckStyles';

export { SUIT_SYMBOLS } from './suits';

export const COLORS = CORE_COLORS;

export const SUIT_COLORS: Record<string, string> = {
  hearts:   COLORS.suitRed,
  diamonds: COLORS.suitRed,
  spades:   COLORS.suitBlack,
  clubs:    COLORS.suitBlack,
};

export const SUIT_DISPLAY_COLORS: Record<string, string> = {
  hearts:   COLORS.suitRed,
  diamonds: COLORS.suitRed,
  spades:   '#FFFFFF',
  clubs:    '#FFFFFF',
};

export { CARD_SIZES } from './cardSizes';
export type { CardSizeKey } from './cardSizes';

export type { DeckStyle } from './deckStyles';
/** @deprecated Use DeckStyle. Kept so existing callers compile. */
export type CardStyle = _DeckStyle;

// Load via expo-font or @expo-google-fonts in _layout.tsx
export const FONTS = {
  heading:     'Outfit_900Black',
  headingBold: 'Outfit_800ExtraBold',
  body:        'DMSans_400Regular',
  bodyMedium:  'DMSans_600SemiBold',
  mono:        'JetBrainsMono_700Bold',
} as const;

// Cinematic display serif for the casino-luxe look (wordmarks, overlay
// titles). System serif stacks — zero extra font payload on any platform.

export const SERIF = Platform.select({
  web: 'Georgia, "Palatino Linotype", "Book Antiqua", "Times New Roman", serif',
  ios: 'Georgia',
  default: 'serif',
}) as string;

export const SERIF_ITALIC_STYLE = { fontFamily: SERIF, fontStyle: 'italic' as const };

