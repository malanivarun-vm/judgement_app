// Cards dealing from the middle of the lobby table out to each taken seat.
//
// DealDeck can't do this: its ghost cards fan out to nowhere in particular,
// because in-game the deal is a flourish rather than a diagram. Here the
// cards have to land on specific chairs, so the targets come in as props.

import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { COLORS } from '../utils/theme';

export interface DealTarget {
  /** Offset from the centre of the table, in points. */
  x: number;
  y: number;
}

const CYCLE_MS = 3600;
const STAGGER_MS = 150;

export default function LobbyDeal({
  targets,
  reduceMotion,
}: {
  targets: DealTarget[];
  reduceMotion?: boolean;
}) {
  const progress = useRef<Animated.Value[]>([]).current;

  // Keep one driver per target as players come and go.
  while (progress.length < targets.length) progress.push(new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion || targets.length === 0) {
      progress.forEach((value) => value.setValue(0));
      return;
    }
    const loops = targets.map((_, index) => {
      const value = progress[index];
      value.setValue(0);
      return Animated.loop(
        Animated.sequence([
          Animated.delay(index * STAGGER_MS),
          Animated.timing(value, {
            toValue: 1,
            duration: CYCLE_MS,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
        ]),
      );
    });
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [progress, reduceMotion, targets]);

  if (reduceMotion || targets.length === 0) return null;

  return (
    <View style={styles.layer} pointerEvents="none">
      {targets.map((target, index) => {
        const value = progress[index];
        if (!value) return null;
        return (
          <Animated.View
            key={index}
            style={[
              styles.card,
              {
                opacity: value.interpolate({
                  inputRange: [0, 0.04, 0.3, 0.44, 0.56],
                  outputRange: [0, 1, 1, 0.9, 0],
                  extrapolate: 'clamp',
                }),
                transform: [
                  {
                    translateX: value.interpolate({
                      inputRange: [0, 0.34, 1],
                      outputRange: [0, target.x, target.x],
                      extrapolate: 'clamp',
                    }),
                  },
                  {
                    translateY: value.interpolate({
                      inputRange: [0, 0.34, 1],
                      outputRange: [0, target.y, target.y],
                      extrapolate: 'clamp',
                    }),
                  },
                  {
                    scale: value.interpolate({
                      inputRange: [0, 0.34, 1],
                      outputRange: [0.55, 1, 1],
                      extrapolate: 'clamp',
                    }),
                  },
                  {
                    rotate: value.interpolate({
                      inputRange: [0, 0.34, 1],
                      outputRange: ['0deg', target.x < 0 ? '-14deg' : '14deg', target.x < 0 ? '-14deg' : '14deg'],
                      extrapolate: 'clamp',
                    }),
                  },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    position: 'absolute',
    width: 19,
    height: 27,
    borderRadius: 4,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.5)',
  },
});
