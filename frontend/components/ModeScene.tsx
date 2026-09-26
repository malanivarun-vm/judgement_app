// The animated scene at the top of each page of the mode picker.
//
// One scene, varied per mode: the fan deals in, the bar row underneath
// draws that mode's round shape (decreasing, flat, alternating), and the
// mode's suit drifts behind it.

import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { COLORS } from '../utils/theme';

const FAN = [
  { rotate: '-32deg', suit: '♥', red: true },
  { rotate: '-19deg', suit: '♠', red: false },
  { rotate: '-6deg', suit: '♦', red: true },
  { rotate: '7deg', suit: '♣', red: false },
  { rotate: '20deg', suit: '♥', red: true },
  { rotate: '33deg', suit: '♠', red: false },
];

const BAR_MAX = 46;

export default function ModeScene({
  suit,
  shape,
  shapeLabel,
  active,
  reduceMotion,
}: {
  suit: string;
  shape: number[];
  shapeLabel: string;
  active: boolean;
  reduceMotion?: boolean;
}) {
  const deal = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion || !active) {
      deal.setValue(1);
      drift.setValue(0.5);
      return;
    }
    deal.setValue(0);
    const dealIn = Animated.timing(deal, {
      toValue: 1,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    const float = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1, duration: 4200, easing: Easing.inOut(Easing.quad), useNativeDriver: true,
        }),
        Animated.timing(drift, {
          toValue: 0, duration: 4200, easing: Easing.inOut(Easing.quad), useNativeDriver: true,
        }),
      ]),
    );
    dealIn.start();
    float.start();
    return () => { dealIn.stop(); float.stop(); };
  }, [deal, drift, active, reduceMotion, suit]);

  return (
    <View style={styles.wrap}>
      <Svg width={220} height={220} style={styles.halo} pointerEvents="none">
        <Defs>
          <RadialGradient id="scene-halo" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0%" stopColor={COLORS.gold} stopOpacity="0.28" />
            <Stop offset="100%" stopColor={COLORS.gold} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={110} cy={110} r={110} fill="url(#scene-halo)" />
      </Svg>

      <Animated.View
        style={[
          styles.crest,
          {
            transform: [
              { translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [2, -6] }) },
            ],
          },
        ]}
      >
        <Text style={styles.crestSuit}>{suit}</Text>
      </Animated.View>

      <View style={styles.fan}>
        {FAN.map((card, index) => (
          <Animated.View
            key={index}
            style={[
              styles.card,
              {
                opacity: deal.interpolate({
                  inputRange: [index * 0.09, Math.min(1, index * 0.09 + 0.22)],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                }),
                transform: [
                  {
                    translateY: deal.interpolate({
                      inputRange: [index * 0.09, Math.min(1, index * 0.09 + 0.3)],
                      outputRange: [-34, 0],
                      extrapolate: 'clamp',
                    }),
                  },
                  { rotate: card.rotate },
                ],
              },
            ]}
          >
            <Text style={[styles.cardSuit, card.red ? styles.red : styles.black]}>{card.suit}</Text>
          </Animated.View>
        ))}
      </View>

      <View style={styles.bars}>
        {shape.map((height, index) => (
          <Animated.View
            key={index}
            style={[
              styles.bar,
              {
                height: Math.max(5, BAR_MAX * height),
                opacity: deal.interpolate({
                  inputRange: [index * 0.08, Math.min(1, index * 0.08 + 0.25)],
                  outputRange: [0.15, 1],
                  extrapolate: 'clamp',
                }),
                transform: [
                  {
                    scaleY: deal.interpolate({
                      inputRange: [index * 0.08, Math.min(1, index * 0.08 + 0.3)],
                      outputRange: [0.08, 1],
                      extrapolate: 'clamp',
                    }),
                  },
                ],
              },
            ]}
          />
        ))}
      </View>

      <Text style={styles.shapeLabel}>{shapeLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 252, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 4 },
  shapeLabel: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.6,
    marginTop: 8,
  },
  halo: { position: 'absolute', top: 0 },
  crest: {
    position: 'absolute',
    top: 18,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6,18,11,0.6)',
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.45)',
  },
  crestSuit: {
    fontSize: 28,
    lineHeight: 34,
    color: COLORS.goldLight,
    fontFamily: 'serif',
  },
  fan: { flexDirection: 'row', alignItems: 'flex-end', height: 104, marginBottom: 18 },
  card: {
    width: 44,
    height: 62,
    marginHorizontal: -7,
    borderRadius: 6,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardSuit: { fontSize: 20, fontFamily: 'serif' },
  red: { color: COLORS.suitRed },
  black: { color: COLORS.suitBlack },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 7, height: BAR_MAX },
  bar: {
    width: 20,
    borderRadius: 4,
    backgroundColor: COLORS.gold,
    // Grow from the table, not from the middle of the bar.
    transformOrigin: 'bottom',
  },
});
