import Feather from '@expo/vector-icons/Feather';
import { BottomNavigation, floatingPillHeight, space } from '@dorm/ui';
import { useGlobalSearchParams, usePathname, useRouter, type Href } from 'expo-router';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from './auth';

type Destination = { label: string; icon: ComponentProps<typeof Feather>['name']; href: Href; detail: string };
export const roleTabs = {
  guest: [
    { label: 'Home', icon: 'home', href: '/', detail: 'Browse featured and recent boarding houses.' },
    { label: 'Search', icon: 'search', href: '/search', detail: 'Filter listings by location and budget.' },
    { label: 'Maps', icon: 'map', href: '/maps', detail: 'Find boarding houses on the map.' },
  ],
  landlord: [
    { label: 'Insights', icon: 'bar-chart-2', href: '/landlord/insights', detail: 'See anonymous views and contact activity.' },
    { label: 'Listings', icon: 'layers', href: '/landlord', detail: 'Manage listings and submissions.' },
    { label: 'Profile', icon: 'user', href: '/landlord/profile', detail: 'Manage public contacts and social links.' },
  ],
  admin: [
    { label: 'Analytics', icon: 'bar-chart-2', href: '/admin', detail: 'See platform activity and moderation totals.' },
    { label: 'Review', icon: 'check-square', href: '/admin/review', detail: 'Review new listings and proposed edits.' },
    { label: 'Users', icon: 'users', href: '/admin/users', detail: 'Manage landlord accounts and listing visibility.' },
  ],
} satisfies Record<string, [Destination, Destination, Destination]>;

function matchTab(path: string, role: keyof typeof roleTabs): 0 | 1 | 2 | null {
  const tabs = roleTabs[role];
  if (path === tabs[0].href) return 0;
  if (path === tabs[1].href) return 1;
  if (path === tabs[2].href) return 2;
  if (role === 'landlord' && path.startsWith('/landlord/profile/')) return 2;
  if (role === 'landlord' && path.startsWith('/landlord/')) return 1;
  if (role === 'admin' && path.startsWith('/admin/users/')) return 2;
  if (role === 'admin' && path.startsWith('/admin/')) return 1;
  return null;
}

export function useRoleChrome(): { group: keyof typeof roleTabs; index: 0 | 1 | 2; path: string; showsHeader: boolean } | null {
  const { role, active } = useAuth();
  const path = usePathname();
  const { source } = useGlobalSearchParams<{ source?: string }>();
  const group = path.startsWith('/admin') ? (role === 'admin' && active ? 'admin' : null)
    : path.startsWith('/landlord') ? (role === 'landlord' && active ? 'landlord' : null) : 'guest';
  if (!group) return null;
  const index = group === 'guest' && path.startsWith('/listing/')
    ? source === 'maps' ? 2 : source === 'search' ? 1 : 0
    : matchTab(path, group);
  if (index === null) return null;
  return { group, index, path, showsHeader: path === roleTabs[group][index].href && path !== '/maps' };
}

function useNavBottomInset() {
  return Math.max(space.xs, useSafeAreaInsets().bottom);
}

export function useNavClearance() {
  return useNavBottomInset() + floatingPillHeight;
}

export function RoleNavigation() {
  const chrome = useRoleChrome();
  const router = useRouter();
  const bottom = useNavBottomInset();
  if (!chrome) return null;
  const { group, index, path } = chrome;
  const [first, second, third] = roleTabs[group];
  const destination = ({ label, icon }: Destination) => ({
    label, icon: (color: string) => <Feather name={icon} color={color} size={21} />,
  });
  return (
    <View pointerEvents="box-none" style={[styles.overlay, { bottom }]}>
      <View pointerEvents="box-none" style={styles.bar}>
        <BottomNavigation key={group} variant="pill" active={index}
          destinations={[destination(first), destination(second), destination(third)]}
          onChange={(next) => { if (next !== index || path !== roleTabs[group][next].href) router.dismissTo(roleTabs[group][next].href); }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', left: 0, right: 0, zIndex: 10 },
  bar: { maxWidth: 428, width: '100%', alignSelf: 'center', paddingHorizontal: 12 },
});

