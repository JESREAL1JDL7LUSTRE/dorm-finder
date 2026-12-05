import { Button, Copy, Field, Heading, Message, space } from '@dorm/ui';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAuth } from '../src/features/auth';
import { BackButton } from '../src/features/back-button';
import { readHostedTestAccounts, type TestRole } from '../src/features/hosted-test-accounts';
import { Page } from '../src/layout';
import { errorMessage, supabase } from '../src/supabase';

const backend = process.env.EXPO_PUBLIC_SUPABASE_URL;
const hostedDevelopment = __DEV__ && Boolean(backend?.startsWith('https://'));
const hostedTestAccounts = hostedDevelopment || process.env.EXPO_PUBLIC_HOSTED_TEST_BUILD === '1'
  ? readHostedTestAccounts(backend, process.env.EXPO_PUBLIC_TEST_ACCOUNTS)
  : null;
const loadLocalDemoAccount = __DEV__ && /^http:\/\/(localhost|127\.0\.0\.1):54321\/?$/.test(backend ?? '')
  ? async (role: TestRole) => {
    const { default: accounts } = await import('../src/demo-accounts.json');
    return { email: accounts[role], password: accounts.password };
  }
  : undefined;
const loadDemoAccount = hostedTestAccounts
  ? (role: TestRole) => Promise.resolve(hostedTestAccounts[role])
  : loadLocalDemoAccount;

export default function Account() {
  const auth = useAuth();
  const router = useRouter();
  const checkingAccount = auth.loading;
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(false);
  const [signInRole, setSignInRole] = useState<TestRole>();

  async function submit() {
    if (!supabase || busy || auth.loading || auth.session) return;
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    try {
      const credentials = { email: email.trim(), password };
      const result = register ? await supabase.auth.signUp(credentials) : await supabase.auth.signInWithPassword(credentials);
      if (result.error) throw result.error;
      if (!result.data.session && register) {
        setConfirmation(true);
        setRegister(false);
        setPassword('');
      }
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function signInDemo(role: TestRole) {
    if (!supabase || busy || auth.loading || auth.session) return;
    if (!loadDemoAccount) {
      setSignInRole(role);
      setError('');
      setConfirmation(false);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await supabase.auth.signInWithPassword(await loadDemoAccount(role));
      if (result.error) throw result.error;
    } catch (cause) {
      setError(errorMessage(cause) + (hostedTestAccounts ? '' : ' Run pnpm db:seed to set up the local demo accounts.'));
    } finally {
      setBusy(false);
    }
  }

  if (auth.role) return <Redirect href={auth.role === 'admin' ? '/admin' : auth.pending ? '/landlord' : '/landlord/insights'} />;
  return (
    <Page narrow>
      <View style={styles.header}>
        <View style={styles.back}>
          <BackButton label="Back to explore" onPress={() => router.dismissTo('/')} />
        </View>
        <Heading accessibilityLevel={1}>{register ? 'Post your dorm' : signInRole ? 'Sign in as ' + signInRole : 'Sign in'}</Heading>
      </View>
      {auth.error ? (
        <Message kind="error" title="Couldn’t check your account" detail={auth.error}
          action={<Button label="Sign out" onPress={() => void supabase?.auth.signOut()} />} />
      ) : !supabase ? (
        <Message title="Accounts are unavailable in preview" detail="Connect Supabase to create an account or sign in." />
      ) : (
        <View style={{ gap: space.md }}>
          {register && <Copy>Create a landlord account and submit one boarding house for verification.</Copy>}
          {!register && signInRole && <Copy>Enter the email and password for your {signInRole} account.</Copy>}
          {confirmation && <Message title="Check your email" detail="Confirm your email address, then sign in to check your admin approval status." />}
          <Field loading={checkingAccount} label="Email" value={email} keyboardType="email-address" autoCapitalize="none" autoComplete="email"
            onChangeText={setEmail} editable={!busy && !auth.loading} />
          <Field loading={checkingAccount} label="Password" value={password} secureTextEntry autoComplete={register ? 'new-password' : 'current-password'}
            onChangeText={setPassword} onSubmitEditing={() => void submit()} editable={!busy && !auth.loading} />
          {error ? <Message title={error} kind="error" /> : null}
          <Button label={register ? 'Create account' : 'Sign in'} busy={busy} disabled={checkingAccount} onPress={() => void submit()} />
          {(loadDemoAccount || hostedDevelopment) && !register && (
            <View style={{ gap: space.xs }}>
              <Heading size="card">{hostedTestAccounts ? 'Test accounts' : hostedDevelopment ? 'Account sign-in' : 'Local demo accounts'}</Heading>
              <Button label="Login as admin" tone="secondary" disabled={busy || auth.loading} onPress={() => void signInDemo('admin')} />
              <Button label="Login as landlord" tone="secondary" disabled={busy || auth.loading} onPress={() => void signInDemo('landlord')} />
              <Button label="Continue as guest" tone="plain" disabled={busy} onPress={() => router.dismissTo('/')} />
            </View>
          )}
          <Button label={register ? 'Already have an account? Sign in' : 'Post your dorm'} tone="secondary"
            disabled={busy || auth.loading} onPress={() => { setRegister(!register); setSignInRole(undefined); setError(''); setConfirmation(false); }} />
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { minHeight: 48, paddingHorizontal: 48, alignItems: 'center', justifyContent: 'center' },
  back: { position: 'absolute', top: 0, bottom: 0, left: 0, justifyContent: 'center' },
});
