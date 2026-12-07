import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

const usageKey = 'dormdito.usage-preference';
const blockedKey = 'dormdito.blocked-landlords';
export const installationKey = 'silong.analytics-installation';
const ownerIdPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const listeners = new Set<() => void>();
let settings = { ready: false, usageEnabled: false, hasUsageChoice: false, blockedOwners: [] as string[] };
let loading: Promise<void> | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

const snapshot = () => settings;

function update(values: Partial<typeof settings>) {
  settings = { ...settings, ...values };
  listeners.forEach((listener) => listener());
}

function readBlocked(raw: string | null) {
  try {
    const ids: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string' && ownerIdPattern.test(id)).slice(0, 200) : [];
  } catch {
    return [];
  }
}

export function loadPrivacyPreferences() {
  loading ??= AsyncStorage.multiGet([usageKey, blockedKey]).then((entries) => {
    const values = new Map(entries);
    const choice = values.get(usageKey);
    update({ ready: true, usageEnabled: choice === 'yes' || choice === 'accepted',
      hasUsageChoice: choice === 'accepted' || choice === 'declined', blockedOwners: readBlocked(values.get(blockedKey) ?? null) });
  }).catch(() => update({ ready: true }));
  return loading;
}

export function usePrivacyPreferences() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function canTrackUsage() {
  return settings.usageEnabled;
}

export async function setUsageEnabled(enabled: boolean) {
  if (enabled) {
    await AsyncStorage.setItem(usageKey, 'accepted');
    update({ usageEnabled: true, hasUsageChoice: true });
    return;
  }
  update({ usageEnabled: false, hasUsageChoice: true });
  try {
    await AsyncStorage.setItem(usageKey, 'declined');
  } catch (error) {
    await AsyncStorage.multiRemove([usageKey, installationKey]).catch(() => {});
    throw error;
  }
  await AsyncStorage.removeItem(installationKey);
}

export async function setBlockedOwners(ownerIds: string[]) {
  const next = [...new Set(ownerIds)];
  if (next.length > 200) throw new Error('Clear the blocked landlord list in Privacy before blocking another landlord.');
  await AsyncStorage.setItem(blockedKey, JSON.stringify(next));
  update({ blockedOwners: next });
}
