// frontend/components/SettingsSheet.tsx
// Full per-device settings, opened from the home screen gear.
import React from 'react';
import { Modal, View, Text, Switch, TouchableOpacity, Pressable, ScrollView, StyleSheet } from 'react-native';
import { COLORS } from '../utils/theme';
import { useSettings } from '../utils/settings';
import { SOUND_PACKS } from '../utils/soundPacks';
import { DECK_STYLES, DECK_STYLE_LABELS } from '../utils/deckStyles';
import PlayingCard from './PlayingCard';

const PREVIEW_CARD = { rank: 'Q', suit: 'hearts' };

export default function SettingsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { settings, update } = useSettings();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close settings" />
      <View style={styles.sheet}>
        <View style={styles.grab} />
        <Text style={styles.heading}>Settings</Text>
        <ScrollView bounces={false}>
          <Row label="Sound">
            <Switch
              testID="settings-sound"
              value={settings.soundOn}
              onValueChange={(v) => update({ soundOn: v })}
              trackColor={{ true: COLORS.gold, false: 'rgba(255,255,255,0.14)' }}
              thumbColor="#1a1408"
            />
          </Row>
          <View style={[styles.row, styles.rowColumn]}>
            <Text style={[styles.label, !settings.soundOn && styles.labelDisabled]}>Sound pack</Text>
            <View style={styles.chips}>
              {SOUND_PACKS.map((pack) => {
                const selected = settings.soundPack === pack.key;
                return (
                  <TouchableOpacity
                    key={pack.key}
                    testID={`sound-pack-${pack.key}`}
                    disabled={!settings.soundOn}
                    onPress={() => update({ soundPack: pack.key })}
                    style={[styles.chip, selected && styles.chipSelected, !settings.soundOn && styles.chipDisabled]}
                  >
                    <Text style={styles.chipIcon}>{pack.icon}</Text>
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{pack.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
          <Row label="Haptics">
            <Switch
              testID="settings-haptics"
              value={settings.hapticsOn}
              onValueChange={(v) => update({ hapticsOn: v })}
              trackColor={{ true: COLORS.gold, false: 'rgba(255,255,255,0.14)' }}
              thumbColor="#1a1408"
            />
          </Row>
          <View style={[styles.row, styles.rowColumn, { borderBottomWidth: 0 }]}>
            <Text style={styles.label}>Deck style</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.deckRow}>
              {DECK_STYLES.map((style) => {
                const selected = settings.deckStyle === style;
                return (
                  <TouchableOpacity
                    key={style}
                    testID={`deck-style-${style}`}
                    onPress={() => update({ deckStyle: style })}
                    style={styles.deckOption}
                    accessibilityState={{ selected }}
                  >
                    <PlayingCard card={PREVIEW_CARD} size="trick" cardStyle={style} highlighted={selected} disabled />
                    <Text style={[styles.deckLabel, selected && styles.deckLabelSelected]}>{DECK_STYLE_LABELS[style]}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </ScrollView>
        <TouchableOpacity testID="settings-done" style={styles.done} onPress={onClose} activeOpacity={0.85}>
          <Text style={styles.doneText}>Done</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(4,12,8,0.62)' },
  sheet: {
    backgroundColor: '#0F2418',
    borderTopWidth: 1,
    borderTopColor: 'rgba(212,175,55,0.35)',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 22,
    maxHeight: '85%',
  },
  grab: { width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)', alignSelf: 'center', marginBottom: 14 },
  heading: { color: COLORS.goldLight, fontSize: 13, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase', marginBottom: 6 },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.10)',
    paddingVertical: 10,
  },
  rowColumn: { flexDirection: 'column', alignItems: 'stretch', gap: 10 },
  label: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  labelDisabled: { color: COLORS.textSecondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, borderRadius: 999,
    borderWidth: 1, borderColor: COLORS.borderGlass, backgroundColor: 'rgba(255,255,255,0.05)',
  },
  chipSelected: { borderColor: COLORS.gold, backgroundColor: 'rgba(212,175,55,0.14)' },
  chipDisabled: { opacity: 0.4 },
  chipIcon: { fontSize: 14, color: COLORS.text },
  chipText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '700' },
  chipTextSelected: { color: COLORS.goldLight },
  // Top padding leaves room for the selected card's lift and glow.
  deckRow: { gap: 14, paddingTop: 16, paddingBottom: 6, paddingHorizontal: 8 },
  deckOption: { alignItems: 'center', gap: 6, minWidth: 64 },
  deckLabel: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '700' },
  deckLabelSelected: { color: COLORS.goldLight },
  done: {
    marginTop: 14, minHeight: 46, borderRadius: 999,
    backgroundColor: COLORS.gold, alignItems: 'center', justifyContent: 'center',
  },
  doneText: { color: '#000', fontSize: 15, fontWeight: '900', letterSpacing: 0.4 },
});
