import Feather from '@expo/vector-icons/Feather';
import { colors, radius, space } from '@dorm/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { socialFields, socialLink, type PublicProfile } from './accounts-data';
import { facebookLink } from './listings/listing';

export type Social = typeof socialFields[number]['field'];

export function availableSocials(profile?: PublicProfile | null, facebookOverride?: string) {
  return socialFields.flatMap((network) => {
    const url = network.field === 'facebook_url' && facebookOverride
      ? facebookLink(facebookOverride) : socialLink(network.field, profile?.[network.field] ?? '');
    return url ? [{ ...network, url }] : [];
  });
}

export function SocialLinks({ items, onOpen, fillRow = false }: {
  items: ReturnType<typeof availableSocials>; onOpen: (url: string, field: Social) => void;
  fillRow?: boolean;
}) {
  if (!items.length) return null;
  const buttons = items.map(({ field, icon, label, url }) => (
    <ContactIconButton key={field} icon={icon} label={'Open on ' + label} onPress={() => onOpen(url, field)} stretch={fillRow} />
  ));
  return fillRow ? <>{buttons}</> : <View style={styles.actions}>{buttons}</View>;
}

export function ContactIconButton({ icon, label, onPress, primary = false, stretch = false }: {
  icon: ComponentProps<typeof Feather>['name']; label: string; onPress: () => void; primary?: boolean;
  stretch?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [styles.social, primary && styles.primary, stretch && styles.stretch, pressed && styles.pressed]}>
      <Feather name={icon} size={19} color={primary ? colors.surface : colors.accent} aria-hidden />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  social: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.control, borderColor: colors.line, borderWidth: 1, backgroundColor: colors.canvas },
  primary: { backgroundColor: colors.accent, borderColor: colors.accent },
  stretch: { flexGrow: 1 },
  pressed: { opacity: 0.7 },
});

