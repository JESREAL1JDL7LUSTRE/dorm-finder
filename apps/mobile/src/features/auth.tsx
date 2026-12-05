import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { errorMessage, supabase, trackAuthRefresh } from '../supabase';

type Role = 'landlord' | 'admin';
type Account = { session: Session | null; role: Role | null; active: boolean; pending: boolean; checking: boolean; loading: boolean; error: string; recheck: () => void };
const Auth = createContext<Account>({ session: null, role: null, active: false, pending: false, checking: false, loading: true, error: '', recheck: () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [attempt, setAttempt] = useState(0);
  const [resolved, setResolved] = useState<{ id: string; attempt: number; role: Role | null; active: boolean; pending: boolean; error: string }>();
  const id = session?.user.id;

  useEffect(() => {
    const subscription = supabase?.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (!next) setResolved(undefined);
      setReady(true);
    });
    const stopRefresh = trackAuthRefresh();
    return () => {
      subscription?.data.subscription.unsubscribe();
      stopRefresh?.();
    };
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!id || !client) return;
    let active = true;
    async function resolveRole() {
      try {
        const [admin, account] = await Promise.all([client!.rpc('is_admin'), client!.rpc('account_access_status')]);
        if (admin.error || account.error) throw admin.error ?? account.error;
        if (active) setResolved({ id: id!, attempt, role: admin.data === true ? 'admin' : 'landlord', active: account.data === 'active', pending: account.data === 'pending', error: '' });
      } catch (error) {
        if (active) setResolved({ id: id!, attempt, role: null, active: false, pending: false, error: errorMessage(error) });
      }
    }
    void resolveRole();
    return () => { active = false; };
  }, [id, attempt]);

  const current = resolved?.id === id ? resolved : undefined;
  return <Auth.Provider value={{ session, role: current?.role ?? null, active: current?.active === true,
    pending: current?.pending === true, checking: Boolean(current && current.attempt !== attempt), loading: !ready || Boolean(id && !current), error: current?.error ?? '',
    recheck: () => setAttempt((value) => value + 1) }}>{children}</Auth.Provider>;
}

export function useAuth() {
  return useContext(Auth);
}
