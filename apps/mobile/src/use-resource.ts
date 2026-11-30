import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { errorMessage } from './supabase';

export function useResource<T>(load: () => Promise<T>, { enabled = true, keepData = false } = {}) {
  const focused = useIsFocused();
  const [attempt, setAttempt] = useState({ pulled: false });
  const request = useMemo(() => ({ load, attempt, enabled, focused }), [load, attempt, enabled, focused]);
  const [completed, setCompleted] = useState<{ request: typeof request; data?: T; error?: string }>();

  useEffect(() => {
    if (!request.enabled || !request.focused) return;
    let active = true;
    request.load().then(
      (data) => { if (active) setCompleted({ request, data }); },
      (error) => {
        if (active) setCompleted((previous) => ({
          request,
          data: keepData && previous?.request.load === request.load ? previous.data : undefined,
          error: errorMessage(error),
        }));
      },
    );
    return () => { active = false; };
  }, [keepData, request]);

  const current = completed?.request === request ? completed : undefined;
  const data = current?.data !== undefined ? current.data
    : keepData && completed?.request.load === load ? completed.data : undefined;
  const refreshing = enabled && focused && attempt.pulled && completed?.request.attempt !== attempt;
  function reload(pulled: boolean) {
    setAttempt({ pulled });
  }

  return {
    data: enabled ? data : undefined,
    error: current?.error,
    loading: enabled && !current && data === undefined,
    update: (data: T) => setCompleted((previous) => previous?.request.load === load ? { ...previous, data } : previous),
    reload: () => reload(false),
    refresh: {
      refreshing,
      onRefresh: () => { if (enabled && focused && !refreshing) reload(true); },
    },
  };
}
