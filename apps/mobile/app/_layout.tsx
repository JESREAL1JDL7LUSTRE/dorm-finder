import { colors } from '@dorm/ui';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { AuthProvider } from '../src/features/auth';
import { DropdownHost } from '../src/features/dropdown';
import { RoleNavigation } from '../src/features/roles';
import { ScreenHeader } from '../src/features/account-header';
import { useAppOpenTracking } from '../src/features/use-app-open-tracking';
import { useFirebaseScreenTracking } from '../src/features/firebase-analytics';
import { usePushNotifications } from '../src/features/use-push-notifications';

export default function RootLayout() {
  const [reduceMotion, setReduceMotion] = useState(true);
  useAppOpenTracking();
  useFirebaseScreenTracking();
  usePushNotifications();

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReduceMotion(value);
    }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);

  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <DropdownHost>
        <ScreenHeader />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas },
          animation: reduceMotion ? 'none' : 'fade' }} />
        <RoleNavigation />
      </DropdownHost>
    </AuthProvider>
  );
}
