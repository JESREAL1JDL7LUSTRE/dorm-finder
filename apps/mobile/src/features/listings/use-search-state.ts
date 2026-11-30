import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

const historyKey = 'silong.recent-searches';
const historyLimit = 7;
export const searchMaxLength = 200;

function normalizeSearch(value: string) {
  return value.trim().replace(/\s+/g, ' ').slice(0, searchMaxLength);
}

let storedSearches: Promise<string[]> | undefined;
let writes = Promise.resolve();

function readSearches() {
  return storedSearches ??= AsyncStorage.getItem(historyKey).then((raw) => {
    const saved: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(saved)) return [];
    return saved.filter((entry): entry is string => typeof entry === 'string')
      .map(normalizeSearch).filter(Boolean).slice(0, historyLimit);
  }).catch(() => []);
}

export function useSearchHistory() {
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    void readSearches().then((saved) => { if (active) setRecent(saved); });
    return () => { active = false; };
  }, []);

  function update(change: (current: string[]) => string[]) {
    const next = readSearches().then(change);
    storedSearches = next;
    void next.then(setRecent);
    writes = writes.then(async () => {
      await AsyncStorage.setItem(historyKey, JSON.stringify(await next));
    }).catch(() => {});
  }

  return {
    recent,
    remember: (value: string) => {
      const term = normalizeSearch(value);
      if (term) update((current) => [term, ...current.filter((entry) => entry.toLowerCase() !== term.toLowerCase())].slice(0, historyLimit));
    },
  };
}

export function useDebouncedSearch(value: string) {
  const normalized = normalizeSearch(value);
  const [query, setQuery] = useState(normalized);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(normalized), 250);
    return () => clearTimeout(timer);
  }, [normalized]);
  return normalized ? query : '';
}
