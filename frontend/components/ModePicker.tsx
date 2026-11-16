// Full-screen game mode picker: one mode per page, swipe between them.
//
// This is a component rather than a route on purpose. The websocket and
// sendAction live inside app/game.tsx, so a pushed screen would have no way
// to commit the choice without passing it back through route params and
// racing the host's own state broadcasts.

import React, { useEffect, useRef } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { COLORS } from '../utils/theme';
import { VARIATIONS, modeDetail } from '../utils/variations';
import ModeScene from './ModeScene';

interface Props {
  visible: boolean;
  variation: string;
  cardsPerRound: number;
  totalRounds: number;
  maxCardsPerRound: number;
  maxRounds: number;
  isHost: boolean;
  reduceMotion?: boolean;
  onSelect: (key: string) => void;
  onConfigChange: (field: 'cards_per_round' | 'total_rounds', delta: number) => void;
  onClose: () => void;
}

export default function ModePicker({
  visible,
  variation,
  cardsPerRound,
  totalRounds,
  maxCardsPerRound,
  maxRounds,
  isHost,
  reduceMotion,
  onSelect,
  onConfigChange,
  onClose,
}: Props) {
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollView | null>(null);
  const selectedIndex = Math.max(0, VARIATIONS.findIndex((v) => v.key === variation));
  const [pageIndex, setPageIndex] = React.useState(selectedIndex);

  // Open on the mode the table is already set to.
  useEffect(() => {
    if (!visible) return;
    setPageIndex(selectedIndex);
    const timer = setTimeout(() => {
      scroller.current?.scrollTo({ x: selectedIndex * width, animated: false });
    }, 0);
    return () => clearTimeout(timer);
  }, [visible, selectedIndex, width]);

  const goTo = (index: number) => {
    const next = Math.max(0, Math.min(VARIATIONS.length - 1, index));
    setPageIndex(next);
    scroller.current?.scrollTo({ x: next * width, animated: true });
  };

  // Arrows only where there is room beside the content; phones swipe.
  const showArrows = width >= 600;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      transparent={false}
      statusBarTranslucent
    >
      <View style={styles.screen}>
        <View style={styles.header}>
          <TouchableOpacity
            testID="mode-picker-close"
            style={styles.headerBtn}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close mode picker"
          >
            <Text style={styles.headerBtnText}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.headerLabel}>
            {isHost ? 'CHOOSE THE GAME' : 'GAME MODE'}
          </Text>
          <Text style={styles.headerCount}>
            {pageIndex + 1}/{VARIATIONS.length}
          </Text>
        </View>

        <View style={styles.pager}>
        <ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          // onScroll, not onMomentumScrollEnd: react-native-web never fires
          // momentum events, which left the page index stuck at 0 on web.
          scrollEventThrottle={16}
          onScroll={(e) => {
            const next = Math.round(e.nativeEvent.contentOffset.x / width);
            const clamped = Math.max(0, Math.min(VARIATIONS.length - 1, next));
            if (clamped !== pageIndex) setPageIndex(clamped);
          }}
          style={styles.pager}
        >
          {VARIATIONS.map((mode, index) => {
            const detail = modeDetail(mode.key);
            const isSelected = mode.key === variation;
            return (
              <ScrollView
                key={mode.key}
                style={{ width }}
                contentContainerStyle={styles.page}
                showsVerticalScrollIndicator={false}
              >
                <ModeScene
                  suit={detail.suit}
                  shape={detail.shape}
                  shapeLabel={detail.shapeLabel}
                  active={index === pageIndex && visible}
                  reduceMotion={reduceMotion}
                />

                <Text style={styles.eyebrow}>{detail.eyebrow}</Text>
                <Text style={styles.name}>{mode.name}</Text>
                <Text style={styles.tagline}>{detail.tagline}</Text>

                <View style={styles.facts}>
                  {detail.facts.map((fact) => (
                    <View key={fact} style={styles.fact}>
                      <Text style={styles.factText}>{fact}</Text>
                    </View>
                  ))}
                </View>

                {detail.needsConfig && (
                  <View style={styles.setup}>
                    <Stepper
                      label="Cards each round"
                      hint={`up to ${maxCardsPerRound} with this many players`}
                      value={cardsPerRound}
                      min={1}
                      max={maxCardsPerRound}
                      disabled={!isHost || !isSelected}
                      onChange={(delta) => onConfigChange('cards_per_round', delta)}
                      testIDPrefix="cards-per-round"
                    />
                    <Stepper
                      label="Number of rounds"
                      hint="about three minutes each"
                      value={totalRounds}
                      min={1}
                      max={maxRounds}
                      disabled={!isHost || !isSelected}
                      onChange={(delta) => onConfigChange('total_rounds', delta)}
                      testIDPrefix="total-rounds"
                    />
                    {!isSelected && isHost && (
                      <Text style={styles.setupHint}>
                        Pick this mode to change its setup.
                      </Text>
                    )}
                  </View>
                )}

                <View style={styles.spacer} />
              </ScrollView>
            );
          })}
        </ScrollView>
        {showArrows && pageIndex > 0 && (
          <TouchableOpacity
            testID="mode-picker-prev"
            style={[styles.arrow, styles.arrowLeft]}
            onPress={() => goTo(pageIndex - 1)}
            accessibilityRole="button"
            accessibilityLabel="Previous mode"
          >
            <Text style={styles.arrowText}>‹</Text>
          </TouchableOpacity>
        )}
        {showArrows && pageIndex < VARIATIONS.length - 1 && (
          <TouchableOpacity
            testID="mode-picker-next"
            style={[styles.arrow, styles.arrowRight]}
            onPress={() => goTo(pageIndex + 1)}
            accessibilityRole="button"
            accessibilityLabel="Next mode"
          >
            <Text style={styles.arrowText}>›</Text>
          </TouchableOpacity>
        )}
        </View>

        <View style={styles.dots}>
          {VARIATIONS.map((mode, index) => (
            <View
              key={mode.key}
              style={[styles.dot, index === pageIndex && styles.dotActive]}
            />
          ))}
        </View>

        <View style={styles.footer}>
          {isHost ? (
            <TouchableOpacity
              testID={`variation-${VARIATIONS[pageIndex]?.key ?? 'v1'}`}
              style={styles.cta}
              activeOpacity={0.85}
              onPress={() => {
                const picked = VARIATIONS[pageIndex];
                if (picked) onSelect(picked.key);
                onClose();
              }}
            >
              <Text style={styles.ctaText}>
                {VARIATIONS[pageIndex]?.key === variation
                  ? `Keep ${VARIATIONS[pageIndex]?.name}`
                  : `Play ${VARIATIONS[pageIndex]?.name}`}
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.guestNote}>
              <Text style={styles.guestNoteText}>
                {VARIATIONS[pageIndex]?.key === variation
                  ? 'This is tonight’s mode'
                  : 'Only the host can change the mode'}
              </Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

function Stepper({
  label,
  hint,
  value,
  min,
  max,
  disabled,
  onChange,
  testIDPrefix,
}: {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (delta: number) => void;
  testIDPrefix: string;
}) {
  return (
    <View style={[styles.stepperRow, disabled && styles.stepperRowDisabled]}>
      <View style={styles.stepperMeta}>
        <Text style={styles.stepperLabel}>{label}</Text>
        <Text style={styles.stepperHint}>{hint}</Text>
      </View>
      <View style={styles.stepper}>
        <TouchableOpacity
          testID={`${testIDPrefix}-minus`}
          style={[styles.stepperBtn, (disabled || value <= min) && styles.stepperBtnOff]}
          disabled={disabled || value <= min}
          onPress={() => onChange(-1)}
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
        >
          <Text style={styles.stepperBtnText}>−</Text>
        </TouchableOpacity>
        <Text style={styles.stepperValue}>{value}</Text>
        <TouchableOpacity
          testID={`${testIDPrefix}-plus`}
          style={[styles.stepperBtn, styles.stepperBtnUp, (disabled || value >= max) && styles.stepperBtnOff]}
          disabled={disabled || value >= max}
          onPress={() => onChange(1)}
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
        >
          <Text style={styles.stepperBtnText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 4,
  },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerBtnText: { color: COLORS.goldLight, fontSize: 26, lineHeight: 30 },
  headerLabel: { color: COLORS.textSecondary, fontSize: 10, fontWeight: '800', letterSpacing: 3 },
  headerCount: { width: 44, textAlign: 'center', color: COLORS.goldLight, fontSize: 12 },
  pager: { flex: 1 },
  arrow: {
    position: 'absolute',
    top: '40%',
    width: 48, height: 48, borderRadius: 24,
    borderWidth: 1, borderColor: COLORS.borderAccent,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center', justifyContent: 'center',
  },
  arrowLeft: { left: 20 },
  arrowRight: { right: 20 },
  arrowText: { color: COLORS.goldLight, fontSize: 28, lineHeight: 32 },
  page: { alignItems: 'center', paddingHorizontal: 28, paddingTop: 4, flexGrow: 1 },
  eyebrow: {
    color: COLORS.gold, fontSize: 10, fontWeight: '800', letterSpacing: 3, marginTop: 10,
    textAlign: 'center',
  },
  name: {
    color: COLORS.text, fontSize: 38, fontWeight: '900', letterSpacing: -1,
    marginTop: 8, textAlign: 'center',
  },
  tagline: {
    color: '#CFCFD4', fontSize: 15, lineHeight: 22, textAlign: 'center',
    marginTop: 10, maxWidth: 300,
  },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 18 },
  fact: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.borderGlass,
    backgroundColor: COLORS.surfaceGlass,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  factText: { color: '#CFCFD4', fontSize: 11, fontWeight: '600' },
  setup: {
    marginTop: 22,
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.borderAccent,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  setupHint: { color: COLORS.textSecondary, fontSize: 11, textAlign: 'center', paddingBottom: 6 },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  stepperRowDisabled: { opacity: 0.45 },
  stepperMeta: { flexShrink: 1, paddingRight: 8 },
  stepperLabel: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  stepperHint: { color: '#7f8a83', fontSize: 11, marginTop: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stepperBtn: {
    width: 44, height: 44, borderRadius: 22,
    borderWidth: 1, borderColor: COLORS.borderGlass,
    backgroundColor: COLORS.surfaceGlass,
    alignItems: 'center', justifyContent: 'center',
  },
  stepperBtnUp: { borderColor: 'rgba(243,229,171,0.4)', backgroundColor: 'rgba(212,175,55,0.16)' },
  stepperBtnOff: { opacity: 0.35 },
  stepperBtnText: { color: COLORS.text, fontSize: 20, lineHeight: 24 },
  stepperValue: { minWidth: 44, textAlign: 'center', color: COLORS.goldLight, fontSize: 24 },
  spacer: { flexGrow: 1, minHeight: 20 },
  dots: { flexDirection: 'row', gap: 7, justifyContent: 'center', paddingVertical: 14 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)' },
  dotActive: { width: 22, backgroundColor: COLORS.gold },
  footer: { paddingHorizontal: 24, paddingBottom: 28 },
  cta: {
    height: 56, borderRadius: 28, backgroundColor: COLORS.gold,
    alignItems: 'center', justifyContent: 'center',
  },
  ctaText: { color: '#10321F', fontSize: 17, fontWeight: '800' },
  guestNote: { height: 56, alignItems: 'center', justifyContent: 'center' },
  guestNoteText: { color: COLORS.textSecondary, fontSize: 13 },
});
