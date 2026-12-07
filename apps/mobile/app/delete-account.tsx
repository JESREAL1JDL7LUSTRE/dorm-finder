import { Button, Copy, Field, Heading, Message } from '@dorm/ui';
import { Stack, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useAuth } from '../src/features/auth';
import { BackButton } from '../src/features/back-button';
import { deleteLandlordAccount, privacyEmail } from '../src/features/privacy-data';
import { Page } from '../src/layout';
import { errorMessage, supabase } from '../src/supabase';

export default function DeleteAccount() {
  const router = useRouter();
  const { session, role, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const accountEmail = session?.user.email ?? email.trim();

  async function removeAccount() {
    if (submitting.current || loading || !accountEmail || !password || role === 'admin') return;
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      await deleteLandlordAccount(accountEmail, password);
      setDeleted(true);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      submitting.current = false;
      setBusy(false);
      setPassword('');
    }
  }

  return (
    <Page narrow>
      <Stack.Screen options={{ title: 'Delete a landlord account | DormDito' }} />
      <BackButton label="Back to previous page" onPress={() => {
        if (busy) return;
        if (router.canGoBack()) router.back();
        else router.replace('/privacy');
      }} />
      <Heading accessibilityLevel={1} size="hero">Delete a landlord account</Heading>
      {deleted ? (
        <Message title="Your account was deleted" detail="Your public profile, listings, and uploaded listing photos have been removed."
          action={<Button label="Back to Explore" onPress={() => router.replace('/')} />} />
      ) : (
        <>
          <Copy>This permanently removes your landlord account, public profile, listings, and uploaded listing photos. Enter your account password to confirm.</Copy>
          {role === 'admin' ? <Message title="Admin accounts need operator assistance" detail={'Email ' + privacyEmail + ' to request deletion.'} />
            : !supabase ? <Message title="Account deletion is temporarily unavailable" detail={'Email ' + privacyEmail + ' for help with your request.'} /> : (
              <>
                {session?.user.email ? <Copy>Account {session.user.email}</Copy> : (
                  <Field label="Account email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email"
                    keyboardType="email-address" editable={!busy && !loading} />
                )}
                <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password"
                  editable={!busy && !loading} />
                {error && <Message kind="error" title="Couldn’t delete your account" detail={error} />}
                <Button label="Permanently delete my account" busy={busy} disabled={loading || !accountEmail || !password}
                  onPress={() => void removeAccount()} />
              </>
            )}
          <Copy>If you can’t sign in, email {privacyEmail} for help with your request.</Copy>
          <Button label="Privacy notice" tone="plain" disabled={busy} onPress={() => router.push('/privacy')} />
        </>
      )}
    </Page>
  );
}
