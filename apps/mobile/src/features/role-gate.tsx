import { Button, Heading, Message, Skeleton, SkeletonBlock } from '@dorm/ui';
import { Redirect, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Page } from '../layout';
import { useAuth } from './auth';
import { BackButton } from './back-button';
import { supabase } from '../supabase';

export function RoleGate({ role, children }: { role: 'landlord' | 'admin'; children: ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  if (!auth.loading && !auth.session) return <Redirect href="/account" />;
  if (auth.loading || auth.role !== role || !auth.active) {
    return (
      <Page narrow>
        <BackButton label="Back to explore" onPress={() => router.dismissTo('/')} />
        <Heading size="hero">Account access</Heading>
        {auth.loading
          ? <Skeleton label="Checking access"><SkeletonBlock width="45%" height={18} /></Skeleton>
          : <Message kind="error" title={auth.error ? 'Couldn’t check your account' : auth.role === role
            ? 'This account is deactivated' : 'This page needs a different account'}
            detail={auth.error || undefined} action={<Button label="Sign out" onPress={() => {
              void supabase?.auth.signOut({ scope: 'local' }).then(() => router.replace('/'));
            }} />} />}
      </Page>
    );
  }
  return children;
}
