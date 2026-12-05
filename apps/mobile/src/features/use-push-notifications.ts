import { useEffect } from 'react';
import { Alert, PermissionsAndroid, Platform, TurboModuleRegistry } from 'react-native';

export function usePushNotifications() {
  useEffect(() => {
    if (Platform.OS !== 'android' || !TurboModuleRegistry.get('NativeRNFBTurboMessaging')) return;

    let active = true;
    let unsubscribeMessage: (() => void) | undefined;
    let unsubscribeToken: (() => void) | undefined;

    async function start() {
      const { getMessaging, getToken, onMessage, onTokenRefresh } = await import('@react-native-firebase/messaging');
      if (!active) return;

      if (Number(Platform.Version) >= 33) {
        const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
        const result = await PermissionsAndroid.request(permission);
        if (!active || result !== PermissionsAndroid.RESULTS.GRANTED) return;
      }

      const messaging = getMessaging();
      unsubscribeMessage = onMessage(messaging, ({ notification }) => {
        if (notification?.title || notification?.body) {
          Alert.alert(notification.title || 'DormDito', notification.body);
        }
      });

      const token = await getToken(messaging);
      if (__DEV__ && active) {
        console.info('DormDito FCM test token:', token);
        unsubscribeToken = onTokenRefresh(messaging, (updated) => console.info('DormDito FCM test token:', updated));
      }
    }

    void start().catch(() => {
      if (__DEV__ && active) console.warn('Could not initialize DormDito push notifications.');
    });

    return () => {
      active = false;
      unsubscribeMessage?.();
      unsubscribeToken?.();
    };
  }, []);
}
