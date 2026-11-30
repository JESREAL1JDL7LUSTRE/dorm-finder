import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { supabase } from '../supabase';
import { recordAppOpen } from './usage-data';

const installationKey = 'silong.analytics-installation';
let installation: Promise<string> | undefined;

function getInstallationId() {
  return installation ??= (async () => {
    const saved = await AsyncStorage.getItem(installationKey).catch(() => null);
    if (saved && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(saved)) return saved;
    const id = randomUUID();
    await AsyncStorage.setItem(installationKey, id).catch(() => {});
    return id;
  })();
}

async function trackOpen() {
  try {
    await recordAppOpen(randomUUID(), await getInstallationId());
  } catch {
    // Tracking is independent of opening the app.
  }
}

export function useAppOpenTracking() {
  const opened = useRef(false);

  useEffect(() => {
    if (!supabase) return;
    function onState(state: string | null | undefined) {
      if (state === 'background') opened.current = false;
      if ((state !== 'active' && state != null) || opened.current) return;
      opened.current = true;
      void trackOpen();
    }

    const subscription = AppState.addEventListener('change', onState);
    onState(AppState.currentState);
    return () => subscription?.remove();
  }, []);
}
