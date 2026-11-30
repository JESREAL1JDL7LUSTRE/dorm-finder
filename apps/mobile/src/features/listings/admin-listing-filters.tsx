import Feather from '@expo/vector-icons/Feather';
import { Field, colors, space } from '@dorm/ui';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DropdownOption, useDropdown } from '../dropdown';
import { searchMaxLength } from './use-search-state';

const options = { all: 'Any', taken: 'Taken', 'not-taken': 'Not Taken' } as const;
export type ListingAvailability = keyof typeof options;
const availabilityValues = ['all', 'taken', 'not-taken'] as const;

export function readListingAvailability(value: unknown): ListingAvailability {
  return value === 'taken' || value === 'not-taken' ? value : 'all';
}

export function takenFilter(value: ListingAvailability) {
  return value === 'all' ? null : value === 'taken';
}

export function AdminListingFilters({ label, search, onSearch, availability, onAvailability }: {
  label: string; search: string; onSearch: (search: string) => void;
  availability: ListingAvailability; onAvailability: (availability: ListingAvailability) => void;
}) {
  const { setAnchor, expanded, toggle: toggleMenu, close } = useDropdown();

  function toggle() {
    toggleMenu(
      <View accessibilityRole="radiogroup" accessibilityLabel="Availability">
        {availabilityValues.map((value) => (
          <DropdownOption key={value} label={options[value]} selected={availability === value} onPress={() => {
            onAvailability(value);
            close();
          }} />
        ))}
      </View>,
      { align: 'end', minWidth: 128 },
    );
  }

  return (
    <Field label={label} placeholder="Search" value={search} onChangeText={onSearch}
      autoCorrect={false} maxLength={searchMaxLength} returnKeyType="search"
      leadingIcon={<Feather name="search" size={15} color={colors.muted} aria-hidden />}
      trailingControl={(
        <Pressable ref={setAnchor} accessibilityRole="button" accessibilityLabel={'Availability: ' + options[availability]}
          aria-expanded={expanded} onPress={toggle} style={styles.trigger}>
          <Text style={styles.label}>{options[availability]}</Text>
          <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={15} color={colors.accent} aria-hidden />
        </Pressable>
      )} />
  );
}

const styles = StyleSheet.create({
  trigger: { minHeight: 44, paddingHorizontal: space.sm, borderLeftWidth: 1, borderLeftColor: colors.line,
    flexDirection: 'row', alignItems: 'center', gap: space.xs },
  label: { color: colors.accent, fontWeight: '700', fontSize: 13 },
});
