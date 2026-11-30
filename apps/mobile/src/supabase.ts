import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, processLock } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import { AppState, Platform } from 'react-native';

function developmentUrl(value: string | undefined) {
  if (!value || !__DEV__ || Platform.OS === 'web') return value;

  const url = new URL(value);
  const loopback = ['localhost', '127.0.0.1', '[::1]'];
  if (!loopback.includes(url.hostname)) return value;

  const hostUri = Constants.expoConfig?.hostUri;
  const expoHost = hostUri && new URL('http://' + hostUri).hostname;
  if (expoHost && !loopback.includes(expoHost)) url.hostname = expoHost;
  else if (Platform.OS === 'android') url.hostname = '10.0.2.2';
  return url.href;
}

const url = developmentUrl(process.env.EXPO_PUBLIC_SUPABASE_URL);
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const supabase = url && key ? createClient(url, key, {
  auth: {
    ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    lock: processLock,
  },
}) : null;

export function database() {
  if (!supabase) throw new Error('Connect Supabase to manage listings.');
  return supabase;
}

export function trackAuthRefresh() {
  if (Platform.OS === 'web' || !supabase) return;
  const client = supabase;
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') void client.auth.startAutoRefresh();
    else void client.auth.stopAutoRefresh();
  });
  return () => subscription.remove();
}

export function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') return error.message;
  return 'Something went wrong. Try again.';
}
