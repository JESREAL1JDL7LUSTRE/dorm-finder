import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { errorMessage, supabase, trackAuthRefresh } from '../supabase';

type Role = 'landlord' | 'admin';
type Account = { session: Session | null; role: Role | null; active: boolean; loading: boolean; error: string };
const Auth = createContext<Account>({ session: null, role: null, active: false, loading: true, error: '' });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [resolved, setResolved] = useState<{ id: string; role: Role | null; active: boolean; error: string }>();
  const id = session?.user.id;

  useEffect(() => {
    const subscription = supabase?.auth.onAuthStateChange((_event, next) => {
      setSession(next);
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
        const [admin, account] = await Promise.all([client!.rpc('is_admin'), client!.rpc('account_is_active')]);
        if (admin.error || account.error) throw admin.error ?? account.error;
        if (active) setResolved({ id: id!, role: admin.data === true ? 'admin' : 'landlord', active: account.data === true, error: '' });
      } catch (error) {
        if (active) setResolved({ id: id!, role: null, active: false, error: errorMessage(error) });
      }
    }
    void resolveRole();
    return () => { active = false; setResolved(undefined); };
  }, [id]);

  const current = resolved?.id === id ? resolved : undefined;
  return <Auth.Provider value={{ session, role: current?.role ?? null, active: current?.active === true,
    loading: !ready || Boolean(id && !current), error: current?.error ?? '' }}>{children}</Auth.Provider>;
}

export function useAuth() {
  return useContext(Auth);
}
