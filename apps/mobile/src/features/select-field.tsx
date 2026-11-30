import Feather from '@expo/vector-icons/Feather';
import { colors } from '@dorm/ui';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DropdownOption, useDropdown } from './dropdown';

export function SelectField<T extends string | number>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (value: T) => void;
}) {
  const name = options.find(([id]) => id === value)?.[1] ?? '';
  return (
    <ChoiceField label={label} valueLabel={name}>
      {(close) => <View accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map(([id, name]) => (
          <DropdownOption key={id} selected={id === value} label={name} onPress={() => { onChange(id); close(); }} />
        ))}
      </View>}
    </ChoiceField>
  );
}

export function ChoiceField({ label, valueLabel, children, minMenuWidth }: {
  label: string; valueLabel: string; children: (close: () => void) => ReactNode; minMenuWidth?: number;
}) {
  const { setAnchor, expanded, toggle, close } = useDropdown();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable ref={setAnchor} accessibilityRole="button" accessibilityLabel={label + ': ' + valueLabel} aria-expanded={expanded}
        style={styles.control} onPress={() => toggle(children(close), { minWidth: minMenuWidth })}>
        <Text style={[styles.label, styles.value]}>{valueLabel}</Text>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.ink} aria-hidden />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1, minWidth: 0, gap: 5 },
  label: { color: colors.ink, fontWeight: '700', fontSize: 13 },
  value: { flexShrink: 1 },
  control: { minHeight: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 11, borderWidth: 1, borderRadius: 11, borderColor: colors.line, backgroundColor: colors.surface, gap: 3 },
});

