import Feather from '@expo/vector-icons/Feather';
import { BottomNavigation, Copy, Heading, colors, radius, space, type BottomNavVariant } from '@dorm/ui';
import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { roleTabs } from './roles';

type Tab = { label: string; icon: ComponentProps<typeof Feather>['name']; detail: string };
const tabs = { Guest: roleTabs.guest, Landlord: roleTabs.landlord, Admin: roleTabs.admin };

type Role = keyof typeof tabs;
const roles: Role[] = ['Guest', 'Landlord', 'Admin'];
const variants: { variant: BottomNavVariant; name: string }[] = [
  { variant: 'pill', name: 'Floating pill' },
  { variant: 'dock', name: 'Labeled dock' },
  { variant: 'segmented', name: 'Segmented' },
];

export function NavigationGallery() {
  const [role, setRole] = useState<Role>('Guest');

  return (
    <View style={styles.section}>
      <Heading>Bottom navigation</Heading>
      <Copy>Choose a role, then tap the tabs in each design to compare them.</Copy>
      <View accessibilityRole="tablist" accessibilityLabel="Role preview" style={styles.roles}>
        {roles.map((name) => (
          <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: role === name }}
            onPress={() => setRole(name)} style={[styles.role, role === name && styles.activeRole]}>
            <Text style={[styles.roleLabel, role === name && styles.activeRoleLabel]}>{name}</Text>
          </Pressable>
        ))}
      </View>
      {variants.map(({ variant, name }) => (
        <NavigationExample key={role + variant} variant={variant} name={name} role={role} />
      ))}
    </View>
  );
}

function NavigationExample({ variant, name, role }: { variant: BottomNavVariant; name: string; role: Role }) {
  const [active, setActive] = useState<0 | 1 | 2>(0);
  const destinations = tabs[role];
  const renderTab = ({ label, icon }: Tab) => ({
    label,
    icon: (color: string) => <Feather name={icon} color={color} size={19} />,
  });

  return (
    <View style={[styles.example, variant !== 'pill' && styles.exampleCard]}>
      <Heading size="card">{name}</Heading>
      <View style={[styles.stage, variant !== 'pill' && styles.stageCard]}>
        {variant !== 'pill' && (
          <View style={styles.destination} accessibilityLiveRegion="polite">
            <Text style={styles.destinationTitle}>{destinations[active].label}</Text>
            <Copy>{destinations[active].detail}</Copy>
          </View>
        )}
        <BottomNavigation variant={variant} active={active} onChange={setActive}
          destinations={[renderTab(destinations[0]), renderTab(destinations[1]), renderTab(destinations[2])]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  roles: { flexDirection: 'row', gap: 4, backgroundColor: colors.soft, borderRadius: radius.control, padding: 4 },
  role: { flex: 1, minHeight: 44, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  activeRole: { backgroundColor: colors.accent },
  roleLabel: { fontSize: 14, color: colors.ink, fontWeight: '700' },
  activeRoleLabel: { color: colors.surface },
  example: { gap: space.xs },
  exampleCard: { padding: space.sm, borderWidth: 1, borderColor: colors.line, borderRadius: radius.panel,
    backgroundColor: colors.surface },
  stage: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: space.xs },
  stageCard: { borderRadius: radius.control, backgroundColor: colors.canvas, padding: space.xs },
  destination: { minHeight: 80, gap: 3, padding: space.xs },
  destinationTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
});
