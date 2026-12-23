// The lobby, drawn as the table you are about to play on.
//
// Seats sit on the same ellipse the gameplay table uses (utils/tableLayout),
// with the local player at the bottom and every free slot shown as an empty
// chair. The middle of the table carries the chosen game mode.

import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop, Circle } from 'react-native-svg';
import { COLORS } from '../utils/theme';
import {
  seatPositions,
  lobbySeatSize,
  localSeatPosition,
  lobbyArcCount,
} from '../utils/tableLayout';
import LobbySeat, { LobbySeatPlayer } from './LobbySeat';
import LobbyDeal, { DealTarget } from './LobbyDeal';

interface Props {
  players: LobbySeatPlayer[];
  yourId: string;
  isHost: boolean;
  maxPlayers: number;
  modeName: string;
  modeSuit: string;
  modeSummary: string;
  onCrestPress: () => void;
  onEmptyPress: () => void;
  onRemoveBot: (id: string) => void;
  reduceMotion?: boolean;
}

export default function LobbyTable({
  players,
  yourId,
  isHost,
  maxPlayers,
  modeName,
  modeSuit,
  modeSummary,
  onCrestPress,
  onEmptyPress,
  onRemoveBot,
  reduceMotion,
}: Props) {
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const breathe = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      breathe.setValue(0.5);
      spin.setValue(0);
      return;
    }
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, {
          toValue: 1, duration: 3200, easing: Easing.inOut(Easing.quad), useNativeDriver: true,
        }),
        Animated.timing(breathe, {
          toValue: 0, duration: 3200, easing: Easing.inOut(Easing.quad), useNativeDriver: true,
        }),
      ]),
    );
    const rotate = Animated.loop(
      Animated.timing(spin, {
        toValue: 1, duration: 48000, easing: Easing.linear, useNativeDriver: true,
      }),
    );
    pulse.start();
    rotate.start();
    return () => { pulse.stop(); rotate.stop(); };
  }, [breathe, spin, reduceMotion]);

  const others = useMemo(() => players.filter((p) => p.id !== yourId), [players, yourId]);
  const you = useMemo(() => players.find((p) => p.id === yourId) ?? null, [players, yourId]);

  const arcCount = lobbyArcCount(players.length, maxPlayers);
  const { width: seatW, height: seatH } = lobbySeatSize(arcCount, stage.w || 360);
  // A card table is wider than it is tall. Without this cap a tall stage
  // stretches the felt upright and the whole thing reads as an egg.
  const tableH = Math.min(stage.h, stage.w * 1.08);
  const tableTop = (stage.h - tableH) / 2;
  const arcSeats = stage.w > 0 ? seatPositions(arcCount, stage.w, tableH, seatW, seatH) : [];
  const localSeat = stage.w > 0 ? localSeatPosition(stage.w, tableH, seatW, seatH) : null;

  // Seat real players as one run in the middle of the arc, so a
  // half-full table looks composed instead of bunched to one side.
  const leadingEmpty = Math.max(0, Math.floor((arcCount - others.length) / 2));
  const slots: (LobbySeatPlayer | null)[] = Array.from({ length: arcCount }, (_, i) => {
    const index = i - leadingEmpty;
    return index >= 0 && index < others.length ? others[index] : null;
  });

  const dealTargets: DealTarget[] = useMemo(() => {
    if (stage.w === 0) return [];
    const points: DealTarget[] = [];
    arcSeats.forEach((seat, index) => {
      if (!slots[index]) return;
      points.push({
        x: (seat.left + seatW / 2 - stage.w / 2) * 0.68,
        y: (seat.top + seatH / 2 - tableH / 2) * 0.68,
      });
    });
    if (localSeat && you) {
      points.push({
        x: (localSeat.left + seatW / 2 - stage.w / 2) * 0.68,
        y: (localSeat.top + seatH / 2 - tableH / 2) * 0.68,
      });
    }
    return points;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage.w, tableH, others.length, leadingEmpty, seatW, seatH, you?.id]);

  const ringSize = Math.min(stage.w, tableH) * 0.62 || 180;

  return (
    <View
      style={styles.stage}
      onLayout={(e) => setStage({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      {stage.w > 0 && (
        <View style={{ position: 'absolute', left: 0, top: tableTop, width: stage.w, height: tableH }}>
          <Svg width={stage.w} height={tableH} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Defs>
              <RadialGradient id="felt" cx="50%" cy="50%" rx="58%" ry="58%">
                <Stop offset="0%" stopColor="#27724B" stopOpacity="0.85" />
                <Stop offset="68%" stopColor="#14452C" stopOpacity="0.55" />
                <Stop offset="100%" stopColor="#0A1C13" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Ellipse
              cx={stage.w / 2}
              cy={tableH / 2}
              rx={Math.max(40, stage.w / 2 - seatW * 0.28)}
              ry={Math.max(40, tableH / 2 - seatH * 0.42)}
              fill="url(#felt)"
            />
            <Ellipse
              cx={stage.w / 2}
              cy={tableH / 2}
              rx={Math.max(36, stage.w / 2 - seatW * 0.62)}
              ry={Math.max(36, tableH / 2 - seatH * 0.78)}
              fill="none"
              stroke={COLORS.gold}
              strokeOpacity={0.18}
              strokeWidth={1}
            />
          </Svg>

          <Animated.View
            pointerEvents="none"
            style={[
              styles.centered,
              {
                width: ringSize,
                height: ringSize,
                left: stage.w / 2 - ringSize / 2,
                top: tableH / 2 - ringSize / 2,
                opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0.8] }),
                transform: [
                  { scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.05] }) },
                ],
              },
            ]}
          >
            <Svg width={ringSize} height={ringSize}>
              <Defs>
                <RadialGradient id="halo" cx="50%" cy="50%" rx="50%" ry="50%">
                  <Stop offset="0%" stopColor={COLORS.gold} stopOpacity="0.34" />
                  <Stop offset="100%" stopColor={COLORS.gold} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Circle cx={ringSize / 2} cy={ringSize / 2} r={ringSize / 2} fill="url(#halo)" />
            </Svg>
          </Animated.View>

          <Animated.View
            pointerEvents="none"
            style={[
              styles.centered,
              {
                width: ringSize,
                height: ringSize,
                left: stage.w / 2 - ringSize / 2,
                top: tableH / 2 - ringSize / 2,
                transform: [
                  {
                    rotate: spin.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', '360deg'],
                    }),
                  },
                ],
              },
            ]}
          >
            <Svg width={ringSize} height={ringSize}>
              <Circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringSize / 2 - 2}
                fill="none"
                stroke={COLORS.goldLight}
                strokeOpacity={0.22}
                strokeWidth={1}
                strokeDasharray="4 14"
              />
            </Svg>
          </Animated.View>

          <LobbyDeal targets={dealTargets} reduceMotion={reduceMotion} />

          <View style={styles.crestWrap} pointerEvents="box-none">
            <TouchableOpacity
              testID="mode-crest"
              style={styles.crest}
              onPress={onCrestPress}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`Game mode: ${modeName}. ${isHost ? 'Tap to change' : 'Tap for details'}`}
            >
              <Text style={styles.crestSuit}>{modeSuit}</Text>
              <Text style={styles.crestName} numberOfLines={1}>{modeName}</Text>
              <Text style={styles.crestSummary} numberOfLines={1}>{modeSummary}</Text>
              <Text style={styles.crestAction}>{isHost ? 'Change ›' : 'Details ›'}</Text>
            </TouchableOpacity>
          </View>

          {arcSeats.map((pos, index) => {
            const player = slots[index] ?? null;
            return (
              <LobbySeat
                key={player ? player.id : `empty-${index}`}
                testID={player ? `player-${player.id}` : `empty-seat-${index}`}
                player={player}
                width={seatW}
                height={seatH}
                index={index}
                reduceMotion={reduceMotion}
                canRemove={Boolean(isHost && player?.is_bot)}
                onRemove={() => player && onRemoveBot(player.id)}
                onPressEmpty={onEmptyPress}
                style={{ left: pos.left, top: pos.top }}
              />
            );
          })}

          {you && localSeat && (
            <LobbySeat
              testID={`player-${you.id}`}
              player={you}
              isYou
              width={seatW}
              height={seatH}
              index={arcSeats.length}
              reduceMotion={reduceMotion}
              style={{ left: localSeat.left, top: localSeat.top }}
            />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, position: 'relative', minHeight: 300 },
  centered: { position: 'absolute' },
  crestWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crest: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    minWidth: 128,
    backgroundColor: 'rgba(6,18,11,0.66)',
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.45)',
  },
  crestSuit: { color: COLORS.goldLight, fontSize: 30, lineHeight: 36, fontFamily: 'serif' },
  crestName: { color: COLORS.text, fontSize: 15, fontWeight: '800', marginTop: -2 },
  crestSummary: { color: COLORS.textSecondary, fontSize: 10, marginTop: 2, maxWidth: 140, textAlign: 'center' },
  crestAction: { color: COLORS.gold, fontSize: 10, fontWeight: '700', letterSpacing: 0.6, marginTop: 4 },
});
