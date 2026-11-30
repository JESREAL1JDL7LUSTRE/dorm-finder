import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { featureDeadline, type FeaturedPeriod } from './featured';

const maxTimeout = 2_147_483_647;

export function useFeaturedClock(listings: readonly FeaturedPeriod[]) {
  const [now, setNow] = useState(Date.now);
  let nextDeadline = Infinity;
  for (const listing of listings) {
    const deadline = featureDeadline(listing);
    if (deadline > now) nextDeadline = Math.min(nextDeadline, deadline);
  }

  useEffect(() => {
    if (!Number.isFinite(nextDeadline)) return;
    const delay = Math.max(0, Math.min(maxTimeout, nextDeadline - Date.now()));
    const timer = setTimeout(() => setNow(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [nextDeadline, now]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(Date.now());
    });
    return () => subscription.remove();
  }, []);

  return now;
}
