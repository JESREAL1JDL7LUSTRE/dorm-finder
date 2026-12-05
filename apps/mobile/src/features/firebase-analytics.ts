import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Platform, TurboModuleRegistry } from 'react-native';
import type { ListingOrder } from './listings/data';

type DiscoveryEvent =
  | ['search_submitted', { source: 'keyboard' | 'recent' }]
  | ['budget_filter_changed', { enabled: boolean }]
  | ['listing_sort_changed', { order: ListingOrder }];

async function withAnalytics(
  track: (sdk: typeof import('@react-native-firebase/analytics')) => void | Promise<void>,
) {
  if (Platform.OS !== 'android' || !TurboModuleRegistry.get('NativeRNFBTurboAnalytics')) return;
  try {
    await track(await import('@react-native-firebase/analytics'));
  } catch {
    // Analytics failures must not interrupt browsing.
  }
}

export function trackDiscovery(...[name, params]: DiscoveryEvent) {
  void withAnalytics(({ getAnalytics, logEvent }) => logEvent(getAnalytics(), name, params));
}

const screens: Readonly<Record<string, string | undefined>> = {
  '/': 'explore',
  '/search': 'search',
  '/maps': 'maps',
};

export function useFirebaseScreenTracking() {
  const pathname = usePathname();
  const screen = screens[pathname];
  useEffect(() => {
    if (!screen) return;
    void withAnalytics(({ getAnalytics, logScreenView }) =>
      logScreenView(getAnalytics(), { screen_name: screen, screen_class: screen }));
  }, [screen]);
}
