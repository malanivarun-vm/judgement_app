// frontend/utils/cardSizes.ts
// Pure card dimensions. No React Native imports so layout helpers are testable.
export const CARD_SIZES = {
  hand:  { width: 52, height: 74  },
  trick: { width: 44, height: 62  },
  small: { width: 32, height: 46  },
  bid:   { width: 44, height: 62  },
} as const;

export type CardSizeKey = keyof typeof CARD_SIZES;
