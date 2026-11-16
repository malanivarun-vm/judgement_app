// rn/components/PlayingCard.tsx
// Drop-in replacement for frontend/components/PlayingCard.tsx
// cardStyle prop: 'minimal' | 'pips' | 'foil' | 'engraved'

import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, Animated,
  StyleSheet, AccessibilityInfo,
} from 'react-native';
import { COLORS, SUIT_SYMBOLS, SUIT_COLORS, CARD_SIZES, CardSizeKey, CardStyle, SERIF } from '../utils/theme';
import { useSettings } from '../utils/settings';

export interface CardData { suit: string; rank: string; }

interface Props {
  card: CardData;
  size?: CardSizeKey;
  scale?: number;
  cardStyle?: CardStyle;
  highlighted?: boolean;
  dimmed?: boolean;
  onPress?: () => void;
  disabled?: boolean;
}

// Pip positions as [xFraction, yFraction] of card area
const PIP_POSITIONS: Record<string, [number, number][]> = {
  'A':  [[0.50, 0.50]],
  '2':  [[0.50, 0.22], [0.50, 0.78]],
  '3':  [[0.50, 0.16], [0.50, 0.50], [0.50, 0.84]],
  '4':  [[0.28, 0.22], [0.72, 0.22], [0.28, 0.78], [0.72, 0.78]],
  '5':  [[0.28, 0.20], [0.72, 0.20], [0.50, 0.50], [0.28, 0.80], [0.72, 0.80]],
  '6':  [[0.28, 0.18], [0.72, 0.18], [0.28, 0.50], [0.72, 0.50], [0.28, 0.82], [0.72, 0.82]],
  '7':  [[0.28, 0.16], [0.72, 0.16], [0.50, 0.33], [0.28, 0.50], [0.72, 0.50], [0.28, 0.84], [0.72, 0.84]],
  '8':  [[0.28, 0.14], [0.72, 0.14], [0.50, 0.30], [0.28, 0.47], [0.72, 0.47], [0.50, 0.64], [0.28, 0.82], [0.72, 0.82]],
  '9':  [[0.28, 0.14], [0.50, 0.14], [0.72, 0.14], [0.28, 0.50], [0.72, 0.50], [0.28, 0.86], [0.50, 0.86], [0.72, 0.86], [0.50, 0.50]],
  '10': [[0.28, 0.12], [0.72, 0.12], [0.50, 0.26], [0.28, 0.42], [0.72, 0.42], [0.28, 0.58], [0.72, 0.58], [0.50, 0.74], [0.28, 0.88], [0.72, 0.88]],
};

const FONT_SIZES: Record<CardSizeKey, { rank: number; suit: number; center: number; pip: number }> = {
  hand:  { rank: 14, suit: 12, center: 28, pip: 11 },
  trick: { rank: 12, suit: 10, center: 20, pip: 9  },
  small: { rank: 9,  suit: 8,  center: 15, pip: 7  },
  bid:   { rank: 11, suit: 9,  center: 17, pip: 8  },
};

const FACE_CARDS = new Set(['J', 'Q', 'K']);

export default function PlayingCard({ card, size = 'hand', scale = 1, cardStyle, highlighted, dimmed, onPress, disabled }: Props) {
  const { settings } = useSettings();
  const effectiveStyle = cardStyle ?? settings.deckStyle;
  const [reduceMotion, setReduceMotion] = useState(false);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const liftAnim  = useRef(new Animated.Value(0)).current;
  const tiltAnim  = useRef(new Animated.Value(0)).current;

  const base  = CARD_SIZES[size];
  const baseF = FONT_SIZES[size];
  const dims  = { width: Math.round(base.width * scale), height: Math.round(base.height * scale) };
  const fonts = {
    rank:   Math.round(baseF.rank * scale),
    suit:   Math.round(baseF.suit * scale),
    center: Math.round(baseF.center * scale),
    pip:    Math.round(baseF.pip * scale),
  };
  const symbol = SUIT_SYMBOLS[card.suit] || '?';
  const color  = SUIT_COLORS[card.suit]  || '#111';
  const isFace = FACE_CARDS.has(card.rank);
  const pips   = PIP_POSITIONS[card.rank];

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: highlighted ? 1.05 : 1, useNativeDriver: true, friction: 6, tension: 140 }),
      Animated.spring(liftAnim,  { toValue: highlighted ? -8  : 0, useNativeDriver: true, friction: 6, tension: 140 }),
    ]).start();
  }, [highlighted, liftAnim, reduceMotion, scaleAnim]);

  const onPressIn = () => {
    if (reduceMotion) return;
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 0.92, useNativeDriver: true, friction: 6, tension: 180 }),
      Animated.spring(liftAnim, { toValue: -2, useNativeDriver: true, friction: 7, tension: 160 }),
      Animated.spring(tiltAnim, { toValue: 1, useNativeDriver: true, friction: 7, tension: 160 }),
    ]).start();
  };
  const onPressOut = () => {
    if (reduceMotion) return;
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: highlighted ? 1.05 : 1, useNativeDriver: true, friction: 6, tension: 140 }),
      Animated.spring(liftAnim, { toValue: highlighted ? -8 : 0, useNativeDriver: true, friction: 6, tension: 140 }),
      Animated.spring(tiltAnim, { toValue: 0, useNativeDriver: true, friction: 7, tension: 160 }),
    ]).start();
  };

  const borderColor = highlighted ? COLORS.gold : effectiveStyle === 'foil' ? 'rgba(212,175,55,0.55)' : 'rgba(210,210,200,0.85)';
  const borderWidth = (highlighted || effectiveStyle === 'foil') ? 1.5 : 1;
  const bgColor     = effectiveStyle === 'foil' ? '#FFFEF6' : '#FFFFFF';

  return (
    <TouchableOpacity
      testID={`card-${card.rank}-${card.suit}`}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled || !onPress}
      activeOpacity={0.95}
    >
      <Animated.View style={[
        styles.card,
        {
          width: dims.width, height: dims.height,
          backgroundColor: bgColor, borderColor, borderWidth,
          opacity: dimmed ? 0.55 : 1,
          shadowColor: highlighted ? COLORS.gold : '#000',
          shadowOpacity: highlighted ? 0.55 : 0.28,
          shadowRadius: highlighted ? 12 : 8,
          elevation: highlighted ? 10 : 5,
          transform: [
            { scale: scaleAnim },
            { translateY: liftAnim },
            {
              rotate: tiltAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['0deg', '-1.8deg'],
              }),
            },
          ],
        },
      ]}>
        {/* Top shine */}
        <View style={[styles.shine, { width: dims.width, height: dims.height * 0.4 }]} />

        {/* Foil corner marks */}
        {effectiveStyle === 'foil' && (
          <>
            <View style={styles.foilTL} />
            <View style={styles.foilBR} />
          </>
        )}

        {/* ── Pips layout ── */}
        {effectiveStyle === 'pips' ? (
          <>
            {/* Top-left corner */}
            <View style={styles.cornerTL}>
              <Text style={[styles.rankTxt, { fontSize: fonts.rank - 2, color }]}>{card.rank}</Text>
              <Text style={{ fontSize: fonts.suit - 2, color, lineHeight: fonts.suit }}>{symbol}</Text>
            </View>
            {/* Bottom-right corner (rotated) */}
            <View style={[styles.cornerBR, { bottom: 4, right: 5 }]}>
              <Text style={[styles.rankTxt, { fontSize: fonts.rank - 2, color }]}>{card.rank}</Text>
              <Text style={{ fontSize: fonts.suit - 2, color, lineHeight: fonts.suit }}>{symbol}</Text>
            </View>

            {isFace || !pips ? (
              /* Face card — framed centre */
              <View style={[styles.faceFrame, { borderColor: `${color}2A` }]}>
                <Text style={[styles.rankTxt, { fontSize: fonts.rank + 6, color }]}>{card.rank}</Text>
                <Text style={{ fontSize: fonts.suit + 2, color }}>{symbol}</Text>
              </View>
            ) : (
              /* Numbered — pip dots */
              pips.map(([xF, yF], i) => {
                const pipSz = card.rank === 'A' ? fonts.center : fonts.pip;
                return (
                  <Text key={i} style={{
                    position: 'absolute',
                    left: xF * dims.width  - pipSz / 2,
                    top:  yF * dims.height - pipSz / 2,
                    fontSize: pipSz, color, lineHeight: pipSz * 1.15,
                  }}>{symbol}</Text>
                );
              })
            )}
          </>
        ) : effectiveStyle === 'engraved' ? (
          /* ── Engraved layout: serif corners, ringed centre glyph ── */
          <View style={styles.minimalInner}>
            <View>
              <Text style={[styles.engravedRank, { fontSize: fonts.rank + 1, lineHeight: fonts.rank + 3, color }]}>{card.rank}</Text>
              <Text style={{ fontSize: fonts.suit - 1, color, lineHeight: fonts.suit + 1 }}>{symbol}</Text>
            </View>
            <View style={styles.centerPip}>
              {isFace ? (
                <View style={[styles.engravedFrame, { borderColor: color, width: dims.width * 0.5, height: dims.height * 0.36 }]}>
                  <Text style={[styles.engravedRank, { fontSize: fonts.center * 0.7, lineHeight: fonts.center * 0.8, color }]}>{card.rank}</Text>
                </View>
              ) : (
                <View style={[styles.engravedRing, { borderColor: color, width: fonts.center * 1.35, height: fonts.center * 1.35, borderRadius: fonts.center * 0.675 }]}>
                  <View style={[styles.engravedHatch, { borderColor: color, borderRadius: fonts.center * 0.6 }]} />
                  <Text style={{ fontSize: fonts.center * 0.85, color, lineHeight: fonts.center * 1.0 }}>{symbol}</Text>
                </View>
              )}
            </View>
            <View style={{ transform: [{ rotate: '180deg' }] }}>
              <Text style={[styles.engravedRank, { fontSize: fonts.rank + 1, lineHeight: fonts.rank + 3, color }]}>{card.rank}</Text>
              <Text style={{ fontSize: fonts.suit - 1, color, lineHeight: fonts.suit + 1 }}>{symbol}</Text>
            </View>
          </View>
        ) : (
          /* ── Minimal / Foil layout ── */
          <View style={styles.minimalInner}>
            <View>
              <Text style={[styles.rankTxt, { fontSize: fonts.rank, color }]}>{card.rank}</Text>
              <Text style={{ fontSize: fonts.suit, color, lineHeight: fonts.suit + 2 }}>{symbol}</Text>
            </View>
            <View style={styles.centerPip}>
              <Text style={{ fontSize: fonts.center, color }}>{symbol}</Text>
            </View>
            <View style={{ transform: [{ rotate: '180deg' }] }}>
              <Text style={[styles.rankTxt, { fontSize: fonts.rank, color }]}>{card.rank}</Text>
              <Text style={{ fontSize: fonts.suit, color, lineHeight: fonts.suit + 2 }}>{symbol}</Text>
            </View>
          </View>
        )}
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 8, overflow: 'hidden',
    shadowOffset: { width: 0, height: 5 },
  },
  shine: {
    position: 'absolute', top: 0, left: 0,
    backgroundColor: 'rgba(255,255,255,0.45)',
    borderTopLeftRadius: 8, borderTopRightRadius: 8,
  },
  foilTL: {
    position: 'absolute', top: 4, left: 4, width: 9, height: 9,
    borderTopWidth: 1, borderLeftWidth: 1,
    borderColor: 'rgba(212,175,55,0.6)',
    borderTopLeftRadius: 2,
  },
  foilBR: {
    position: 'absolute', bottom: 4, right: 4, width: 9, height: 9,
    borderBottomWidth: 1, borderRightWidth: 1,
    borderColor: 'rgba(212,175,55,0.6)',
    borderBottomRightRadius: 2,
  },
  cornerTL: { position: 'absolute', top: 4, left: 5 },
  cornerBR: { position: 'absolute', transform: [{ rotate: '180deg' }] },
  faceFrame: {
    position: 'absolute', top: 14, bottom: 14, left: 9, right: 9,
    borderWidth: 1, borderRadius: 4,
    alignItems: 'center', justifyContent: 'center',
  },
  minimalInner: {
    flex: 1, paddingHorizontal: 6, paddingVertical: 5,
    justifyContent: 'space-between',
  },
  centerPip: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  engravedRank: { fontFamily: SERIF, fontWeight: '700' },
  engravedRing: {
    borderWidth: 1.2, alignItems: 'center', justifyContent: 'center',
  },
  engravedHatch: {
    position: 'absolute', top: 3, left: 3, right: 3, bottom: 3,
    borderWidth: 1, borderStyle: 'dashed', opacity: 0.55,
  },
  engravedFrame: {
    borderWidth: 1.2, borderRadius: 3, alignItems: 'center', justifyContent: 'center',
  },
  rankTxt: { fontWeight: '900', lineHeight: 18 },
});
