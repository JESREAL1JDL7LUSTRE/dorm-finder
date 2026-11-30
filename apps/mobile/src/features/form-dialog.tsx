import { Heading, colors, radius, space } from '@dorm/ui';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

export function FormDialog({ title, onClose, children, closeLabel = 'Close dialog' }: {
  title: string; onClose: () => void; children: ReactNode; closeLabel?: string;
}) {
  return (
    <Modal transparent onRequestClose={onClose} animationType="none">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel={closeLabel} accessibilityRole="button" onPress={onClose} />
        <View style={styles.panel} accessibilityViewIsModal>
          <Heading size="card">{title}</Heading>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#17312b73', alignItems: 'center', justifyContent: 'center', padding: space.md },
  panel: { width: '100%', maxWidth: 320, gap: space.xs, backgroundColor: colors.surface, padding: space.md, borderRadius: radius.panel },
});
