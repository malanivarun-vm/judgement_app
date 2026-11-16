// frontend/components/TableMenuSheet.tsx
// Quick toggles for the table and lobby. Deck picker deliberately absent;
// it lives on the home screen gear.
import React from 'react';
import { Modal, View, Text, Switch, TouchableOpacity, Pressable, StyleSheet } from 'react-native';
import { COLORS } from '../utils/theme';
import { useSettings } from '../utils/settings';
import { SOUND_PACKS } from '../utils/soundPacks';

interface Props {
  visible: boolean;
  onClose: () => void;
  onHowToPlay: () => void;
  onLeave: () => void;
}

export default function TableMenuSheet({ visible, onClose, onHowToPlay, onLeave }: Props) {
  const { settings, update } = useSettings();
  const packLabel = SOUND_PACKS.find((p) => p.key === settings.soundPack)?.label ?? 'Luxury';
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close menu" />
      <View style={styles.sheet}>
        <View style={styles.grab} />
        <Text style={styles.heading}>Table</Text>
        <View style={styles.item}>
          <View>
            <Text style={styles.label}>Sound</Text>
            <Text style={styles.sub}>{packLabel} pack</Text>
          </View>
          <Switch
            testID="menu-sound"
            value={settings.soundOn}
            onValueChange={(v) => update({ soundOn: v })}
            trackColor={{ true: COLORS.gold, false: 'rgba(255,255,255,0.14)' }}
            thumbColor="#1a1408"
          />
        </View>
        <View style={styles.item}>
          <Text style={styles.label}>Haptics</Text>
          <Switch
            testID="menu-haptics"
            value={settings.hapticsOn}
            onValueChange={(v) => update({ hapticsOn: v })}
            trackColor={{ true: COLORS.gold, false: 'rgba(255,255,255,0.14)' }}
            thumbColor="#1a1408"
          />
        </View>
        <TouchableOpacity testID="menu-how-to-play" style={styles.item} onPress={() => { onClose(); onHowToPlay(); }}>
          <Text style={styles.label}>How to play</Text>
          <Text style={styles.chev}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="menu-leave" style={[styles.item, styles.itemLast]} onPress={() => { onClose(); onLeave(); }}>
          <Text style={[styles.label, styles.danger]}>Leave table</Text>
          <Text style={[styles.chev, styles.danger]}>›</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(4,12,8,0.62)' },
  sheet: {
    backgroundColor: '#0F2418',
    borderTopWidth: 1, borderTopColor: 'rgba(212,175,55,0.35)',
    borderTopLeftRadius: 22, borderTopRightRadius: 22,
    paddingHorizontal: 18, paddingTop: 10, paddingBottom: 22,
  },
  grab: { width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)', alignSelf: 'center', marginBottom: 14 },
  heading: { color: COLORS.goldLight, fontSize: 13, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase', marginBottom: 8 },
  item: {
    minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.10)',
  },
  itemLast: { borderBottomWidth: 0 },
  label: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  sub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  chev: { color: COLORS.textSecondary, fontSize: 20 },
  danger: { color: COLORS.danger },
});
