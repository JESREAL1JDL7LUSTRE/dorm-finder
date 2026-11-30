import { colors, radius } from '@dorm/ui';
import { StyleSheet, Text } from 'react-native';

export function TakenBadge() {
  return <Text style={styles.badge}>Taken</Text>;
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, overflow: 'hidden',
    borderRadius: radius.pill, backgroundColor: colors.warm, color: colors.ink, fontSize: 11, fontWeight: '700' },
});
