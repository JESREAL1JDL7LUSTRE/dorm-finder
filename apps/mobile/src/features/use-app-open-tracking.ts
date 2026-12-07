import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { supabase } from '../supabase';
import { canTrackUsage, installationKey, usePrivacyPreferences } from './privacy-preferences';
import { recordAppOpen } from './usage-data';

async function trackOpen() {
  try {
    const saved = await AsyncStorage.getItem(installationKey);
    if (!canTrackUsage()) return;
    const id = saved && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(saved) ? saved : randomUUID();
    if (id !== saved) await AsyncStorage.setItem(installationKey, id);
    if (canTrackUsage()) await recordAppOpen(randomUUID(), id);
  } catch {
    // Tracking is independent of opening the app.
  }
}

export function useAppOpenTracking() {
  const opened = useRef(false);
  const { usageEnabled } = usePrivacyPreferences();

  useEffect(() => {
    if (!supabase || !usageEnabled) {
      opened.current = false;
      return;
    }
    function onState(state: string | null | undefined) {
      if (state === 'background') opened.current = false;
      if ((state !== 'active' && state != null) || opened.current) return;
      opened.current = true;
      void trackOpen();
    }

    const subscription = AppState.addEventListener('change', onState);
    onState(AppState.currentState);
    return () => subscription?.remove();
  }, [usageEnabled]);
}
