// One chair at the lobby table.
//
// Deliberately NOT OpponentSeat: that component is shaped around a live
// round (bid, tricks won, score, card count, phase), none of which exists
// before a game starts. This one carries identity only.

import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { COLORS } from '../utils/theme';

export interface LobbySeatPlayer {
  id: string;
  name: string;
  is_host?: boolean;
  is_bot?: boolean;
  is_connected: boolean;
}

interface Props {
  /** Absent means an empty chair. */
  player?: LobbySeatPlayer | null;
  isYou?: boolean;
  width: number;
  height: number;
  /** Host-only control on bot chairs. */
  canRemove?: boolean;
  onRemove?: () => void;
  onPressEmpty?: () => void;
  /** Staggers the entrance so seats settle in sequence. */
  index?: number;
  reduceMotion?: boolean;
  style?: ViewStyle;
  testID?: string;
}

export default function LobbySeat({
  player,
  isYou,
  width,
  height,
  canRemove,
  onRemove,
  onPressEmpty,
  index = 0,
  reduceMotion,
  style,
  testID,
}: Props) {
  const enter = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion) {
      enter.setValue(1);
      return;
    }
    Animated.spring(enter, {
      toValue: 1,
      speed: 13,
      bounciness: 7,
      delay: Math.min(index, 6) * 55,
      useNativeDriver: true,
    }).start();
  }, [enter, index, reduceMotion]);

  const animatedStyle = {
    opacity: enter,
    transform: [
      { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }) },
    ],
  };

  if (!player) {
    return (
      <Animated.View style={[styles.wrap, { width, height }, style, animatedStyle]}>
        <TouchableOpacity
          testID={testID}
          style={styles.emptyTap}
          onPress={onPressEmpty}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Fill this seat"
        >
          <View style={[styles.avatar, styles.avatarEmpty]}>
            <Text style={styles.emptyPlus}>+</Text>
          </View>
          <Text style={styles.emptyLabel} numberOfLines={1}>Open seat</Text>
        </TouchableOpacity>
      </Animated.View>
    );
  }

  const initial = player.is_bot ? '♟' : (player.name[0]?.toUpperCase() ?? '?');

  return (
    <Animated.View testID={testID} style={[styles.wrap, { width, height }, style, animatedStyle]}>
      <View
        style={[
          styles.avatar,
          isYou && styles.avatarYou,
          !player.is_connected && styles.avatarAway,
        ]}
      >
        <Text style={[styles.initial, isYou && styles.initialYou]}>{initial}</Text>
        {player.is_host && (
          <View style={styles.crown}>
            <Text style={styles.crownText}>♛</Text>
          </View>
        )}
      </View>

      <Text
        style={[styles.name, isYou && styles.nameYou, !player.is_connected && styles.nameAway]}
        numberOfLines={1}
      >
        {isYou ? 'You' : player.name}
      </Text>

      {!player.is_connected && <Text style={styles.away}>away</Text>}

      {canRemove && (
        <TouchableOpacity
          testID={`remove-bot-${player.id}`}
          style={[styles.remove, { left: '50%', marginLeft: -34 }]}
          onPress={onRemove}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${player.name}`}
        >
          <Text style={styles.removeText}>×</Text>
        </TouchableOpacity>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 4,
  },
  emptyTap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 4,
    width: '100%',
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: COLORS.borderGlass,
  },
  avatarYou: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(212,175,55,0.2)',
    borderColor: 'rgba(243,229,171,0.55)',
    borderWidth: 1.5,
  },
  avatarAway: { opacity: 0.45 },
  avatarEmpty: {
    backgroundColor: 'transparent',
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.22)',
  },
  initial: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  initialYou: { color: COLORS.goldLight, fontSize: 18 },
  emptyPlus: { color: '#6b7a70', fontSize: 20, fontWeight: '600', lineHeight: 24 },
  emptyLabel: { color: '#6b7a70', fontSize: 10, fontWeight: '600' },
  crown: {
    position: 'absolute',
    top: -9,
    right: -5,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#0B2117',
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  crownText: { color: COLORS.gold, fontSize: 9, lineHeight: 12 },
  name: { color: COLORS.text, fontSize: 11, fontWeight: '600', maxWidth: '100%' },
  nameYou: { color: COLORS.goldLight, fontWeight: '700' },
  nameAway: { color: COLORS.textSecondary },
  away: { color: COLORS.textSecondary, fontSize: 9, letterSpacing: 0.5 },
  remove: {
    position: 'absolute',
    top: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(239,68,68,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { color: COLORS.text, fontSize: 13, fontWeight: '700', lineHeight: 15 },
});
