import { Button, Heading, Message, Skeleton, SkeletonBlock, space } from '@dorm/ui';
import { Redirect, useRouter } from 'expo-router';
import { View } from 'react-native';
import type { ReactNode } from 'react';
import { Page } from '../layout';
import { useAuth } from './auth';
import { BackButton } from './back-button';
import { supabase } from '../supabase';

export function RoleGate({ role, children, allowPending = false }: { role: 'landlord' | 'admin'; children: ReactNode; allowPending?: boolean }) {
  const auth = useAuth();
  const router = useRouter();
  const signOut = () => {
    void supabase?.auth.signOut({ scope: 'local' }).then(() => router.replace('/'));
  };
  if (!auth.loading && !auth.session) return <Redirect href="/account" />;
  if (auth.loading || auth.role !== role || (!auth.active && !(allowPending && auth.pending))) {
    return (
      <Page narrow>
        <BackButton label="Back to explore" onPress={() => router.dismissTo('/')} />
        <Heading size="hero">Account access</Heading>
        {auth.loading
          ? <Skeleton label="Checking access"><SkeletonBlock width="45%" height={18} /></Skeleton>
          : auth.pending && auth.role === role
            ? <Message title="Pending admin approval" detail="Submit a listing for review before an admin can approve your account."
                action={<View style={{ gap: space.xs }}>
                  <Button label="My verification listing" onPress={() => router.dismissTo('/landlord')} />
                  <Button label="Check approval status" busy={auth.checking} onPress={auth.recheck} />
                  <Button label="Sign out" tone="secondary" onPress={signOut} />
                </View>} />
            : <Message kind="error" title={auth.error ? 'Couldn’t check your account' : auth.role === role
              ? 'This account is deactivated' : 'This page needs a different account'}
              detail={auth.error || undefined} action={<Button label="Sign out" onPress={signOut} />} />}
      </Page>
    );
  }
  return children;
}
