import { Button, Copy, Heading, colors, radius, space } from '@dorm/ui';
import { Modal, StyleSheet, View } from 'react-native';

export function MapLocationPrompt({ onLocate, onBrowse }: { onLocate: () => void; onBrowse: () => void }) {
  return (
    <Modal transparent animationType="none" onRequestClose={onBrowse}>
      <View style={styles.overlay}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <Heading size="card">Start near you?</Heading>
          <Copy>Use your location to center the map. DormDito sends an approximate location to its server to sort nearby boarding houses.</Copy>
          <Button label="Use my location" onPress={onLocate} />
          <Button label="Browse map" tone="secondary" onPress={onBrowse} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.md, backgroundColor: '#17312b73' },
  dialog: { width: '100%', maxWidth: 350, padding: space.md, borderRadius: radius.panel,
    backgroundColor: colors.surface, gap: space.sm },
});
