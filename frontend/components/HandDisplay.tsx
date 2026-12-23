// Scrollable hand grid — auto-scales cards so the hand always fits
// within the screen width in at most two rows.

import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  PanResponder,
  View,
  Text,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import PlayingCard, { CardData } from './PlayingCard';
import { COLORS, CardStyle } from '../utils/theme';
import { handLayout, HAND_GAP, HAND_CHROME } from '../utils/handLayout';
import { cardKey, playVector, pruneHidden, ScreenPoint } from '../utils/playedCards';

interface HandDisplayProps {
  hand: CardData[];
  /** Indices of cards the player is allowed to play. null = not your turn. */
  playableIndices?: Set<number> | null;
  onPlayCard?: (card: CardData, index: number) => void;
  phase?: string;
  cardStyle?: CardStyle;
  showLabel?: boolean;
  /** Tints the label gold when it's the local player's turn. */
  labelActive?: boolean;
  /** Centre of the trick slot in window coordinates. Tapped cards fly here. */
  playTarget?: ScreenPoint | null;
  /** Advances when the server accepts or rejects a local play. */
  playResolutionKey?: number;
}

function DealtCard({
  index,
  reduceMotion,
  children,
}: {
  index: number;
  reduceMotion: boolean;
  children: React.ReactNode;
}) {
  const deal = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  // The stagger uses the index the card was dealt at. Reading it from a ref
  // keeps the deal from replaying when an earlier card is played and every
  // later card's index shifts down.
  const dealtIndex = useRef(index).current;

  useEffect(() => {
    if (reduceMotion) {
      deal.setValue(1);
      return;
    }
    deal.setValue(0);
    Animated.sequence([
      Animated.delay(Math.min(dealtIndex, 12) * 42),
      Animated.spring(deal, {
        toValue: 1,
        speed: 18,
        bounciness: 7,
        useNativeDriver: true,
      }),
    ]).start();
  }, [deal, dealtIndex, reduceMotion]);

  const startRotation = index % 2 === 0 ? '-9deg' : '9deg';
  const startX = ((index % 7) - 3) * 10;
  return (
    <Animated.View
      style={{
        opacity: deal.interpolate({ inputRange: [0, 0.28, 1], outputRange: [0, 1, 1] }),
        transform: [
          { translateX: deal.interpolate({ inputRange: [0, 1], outputRange: [startX, 0] }) },
          { translateY: deal.interpolate({ inputRange: [0, 1], outputRange: [-250, 0] }) },
          { scale: deal.interpolate({ inputRange: [0, 0.72, 1], outputRange: [0.74, 1.04, 1] }) },
          { rotate: deal.interpolate({ inputRange: [0, 1], outputRange: [startRotation, '0deg'] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

function GestureCard({
  canPlay,
  playPhase,
  reduceMotion,
  playTarget,
  onCommit,
  children,
}: {
  canPlay: boolean;
  playPhase: boolean;
  reduceMotion: boolean;
  playTarget?: ScreenPoint | null;
  onCommit?: () => void;
  children: (tapFly: () => void) => React.ReactNode;
}) {
  const drag = useRef(new Animated.ValueXY()).current;
  const shake = useRef(new Animated.Value(0)).current;
  const committing = useRef(false);
  const canPlayRef = useRef(canPlay);
  const playPhaseRef = useRef(playPhase);
  const commitRef = useRef(onCommit);
  canPlayRef.current = canPlay;
  playPhaseRef.current = playPhase;
  commitRef.current = onCommit;
  const cardRef = useRef<View>(null);

  const finishCommit = () => {
    commitRef.current?.();
    drag.setValue({ x: 0, y: 0 });
    committing.current = false;
  };

  const tapFly = () => {
    if (committing.current || !canPlayRef.current || !commitRef.current) return;
    committing.current = true;
    if (reduceMotion || !playTarget || !cardRef.current) {
      finishCommit();
      return;
    }
    cardRef.current.measureInWindow((x, y, width, height) => {
      const vector = playVector({ x, y, width, height }, playTarget);
      Animated.timing(drag, {
        toValue: { x: vector.dx, y: vector.dy },
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(finishCommit);
    });
  };

  const snapBack = () => {
    Animated.spring(drag, {
      toValue: { x: 0, y: 0 },
      speed: 20,
      bounciness: 8,
      useNativeDriver: true,
    }).start();
  };

  const reject = () => {
    snapBack();
    if (reduceMotion) return;
    shake.setValue(0);
    Animated.sequence([
      Animated.timing(shake, { toValue: -8, duration: 45, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 8, duration: 70, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -5, duration: 55, useNativeDriver: true }),
      Animated.spring(shake, { toValue: 0, speed: 25, useNativeDriver: true }),
    ]).start();
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        playPhaseRef.current && (Math.abs(gesture.dy) > 6 || Math.abs(gesture.dx) > 9),
      onPanResponderMove: (_, gesture) => {
        if (committing.current) return;
        drag.setValue({
          x: gesture.dx,
          y: Math.min(18, gesture.dy),
        });
      },
      onPanResponderRelease: (_, gesture) => {
        const thrown = gesture.dy < -42 || gesture.vy < -0.42;
        if (!thrown) {
          snapBack();
          return;
        }
        if (!canPlayRef.current || !commitRef.current) {
          reject();
          return;
        }
        committing.current = true;
        Animated.timing(drag, {
          toValue: { x: gesture.dx * 0.3, y: -190 },
          duration: 170,
          useNativeDriver: true,
        }).start(() => {
          commitRef.current?.();
          drag.setValue({ x: 0, y: 0 });
          committing.current = false;
        });
      },
      onPanResponderTerminate: snapBack,
    }),
  ).current;

  return (
    <Animated.View
      ref={cardRef}
      {...panResponder.panHandlers}
      style={{
        zIndex: 5,
        transform: [
          { translateX: Animated.add(drag.x, shake) },
          { translateY: drag.y },
          {
            rotate: drag.x.interpolate({
              inputRange: [-120, 0, 120],
              outputRange: ['-13deg', '0deg', '13deg'],
              extrapolate: 'clamp',
            }),
          },
          {
            scale: drag.y.interpolate({
              inputRange: [-180, 0, 20],
              outputRange: [1.12, 1, 0.97],
              extrapolate: 'clamp',
            }),
          },
        ],
        shadowColor: '#000',
        shadowOpacity: 0.42,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 8 },
        elevation: 9,
      }}
    >
      {children(tapFly)}
    </Animated.View>
  );
}

export default function HandDisplay({
  hand,
  playableIndices = null,
  onPlayCard,
  phase,
  cardStyle = 'minimal',
  showLabel = true,
  labelActive = false,
  playTarget = null,
  playResolutionKey = 0,
}: HandDisplayProps) {
  const { width } = useWindowDimensions();
  const [reduceMotion, setReduceMotion] = useState(false);
  // Cards the local player has thrown but the server has not yet removed.
  const [hiddenKeys, setHiddenKeys] = useState<string[]>([]);
  useEffect(() => {
    setHiddenKeys((prev) => pruneHidden(prev, hand));
  }, [hand]);
  // An accepted or rejected play resolves every optimistic hide.
  useEffect(() => {
    setHiddenKeys((prev) => (prev.length === 0 ? prev : []));
  }, [playResolutionKey]);
  const isPlayPhase = phase === 'playing';
  const layout = handLayout(hand.length, width - HAND_CHROME);
  const scale = layout.scale;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
  }, []);

  return (
    <View style={styles.container}>
      {showLabel && (
        <Text style={[styles.label, labelActive && styles.labelActive]}>
          Your hand · {hand.length} card{hand.length !== 1 ? 's' : ''}
        </Text>
      )}

      {/* A plain View, not a ScrollView: three rows always fit, and a scroll
          container would clip a card flying up to the trick. */}
      <View style={styles.grid}>
        {hand.map((card, i) => {
          const canPlay  = isPlayPhase && !!playableIndices?.has(i);
          const isDimmed = isPlayPhase && playableIndices != null && !playableIndices.has(i);
          const key = cardKey(card);
          const hidden = hiddenKeys.includes(key);
          const commit = canPlay && onPlayCard
            ? () => { setHiddenKeys((prev) => (prev.includes(key) ? prev : [...prev, key])); onPlayCard(card, i); }
            : undefined;

          return (
            <DealtCard key={key} index={i} reduceMotion={reduceMotion}>
              <GestureCard
                canPlay={canPlay}
                playPhase={isPlayPhase}
                reduceMotion={reduceMotion}
                playTarget={playTarget}
                onCommit={commit}
              >
                {(tapFly) => (
                  <View style={hidden ? styles.hiddenCard : undefined} pointerEvents={hidden ? 'none' : 'auto'}>
                    <PlayingCard
                      card={card}
                      size="hand"
                      scale={scale}
                      cardStyle={cardStyle}
                      highlighted={canPlay}
                      dimmed={isDimmed}
                      onPress={commit ? tapFly : undefined}
                      disabled={!canPlay}
                    />
                  </View>
                )}
              </GestureCard>
            </DealtCard>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 10,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    marginBottom: 8,
    paddingLeft: 2,
  },
  labelActive: {
    color: COLORS.goldLight,
  },
  hiddenCard: { opacity: 0 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: HAND_GAP,
    justifyContent: 'center',
    paddingTop: 14,
    paddingBottom: 6,
  },
});
