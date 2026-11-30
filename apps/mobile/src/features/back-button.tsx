import Feather from '@expo/vector-icons/Feather';
import { colors } from '@dorm/ui';
import { Pressable, StyleSheet } from 'react-native';

export function BackButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <Feather name="arrow-left" size={24} color={colors.ink} aria-hidden />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignSelf: 'flex-start', width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.55 },
});
