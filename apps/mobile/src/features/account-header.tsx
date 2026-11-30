import Feather from '@expo/vector-icons/Feather';
import { Button, Copy, Heading, Message, colors, radius, space } from '@dorm/ui';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { database, errorMessage } from '../supabase';
import { useAuth } from './auth';
import { useRoleChrome } from './roles';

export function ScreenHeader() {
  const chrome = useRoleChrome();
  const { role, active, session } = useAuth();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!chrome?.showsHeader) return null;
  const { group } = chrome;
  const action = session ? 'Sign out' : 'Sign in';

  async function signOut() {
    setBusy(true);
    setError('');
    try {
      const result = await database().auth.signOut({ scope: 'local' });
      if (result.error) throw result.error;
      setMenu(false);
      router.replace('/');
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.header}>
        <View style={styles.brand}>
          <View style={styles.mark}><Feather name="home" size={16} color={colors.surface} /></View>
          <Text style={styles.wordmark}>silong</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={action}
          onPress={() => {
            if (session) { setError(''); setMenu(true); return; }
            router.push('/account');
          }} style={styles.roleButton}>
          <Text style={styles.action}>{action}</Text>
        </Pressable>
      </View>
      {menu && (
        <Modal transparent animationType="none" onRequestClose={() => { if (!busy) setMenu(false); }}>
          <View style={styles.overlay}>
            <Pressable accessibilityRole="button" accessibilityLabel="Close sign-out confirmation" onPress={() => {
              if (!busy) setMenu(false);
            }}
              style={StyleSheet.absoluteFill} />
            <View accessibilityViewIsModal style={styles.menu}>
              <Heading size="card">Are you sure you want to sign out?</Heading>
              {group !== 'guest' && <Copy>You can explore public listings and stay signed in.</Copy>}
              <Button label="Sign out" busy={busy} onPress={() => void signOut()} />
              {group !== 'guest' ? (
                <Button label="Explore as guest" tone="secondary" disabled={busy}
                  onPress={() => { setMenu(false); router.replace('/'); }} />
              ) : role && active ? (
                <Button label="Return to dashboard" tone="secondary" disabled={busy}
                  onPress={() => { setMenu(false); router.replace(role === 'admin' ? '/admin' : '/landlord/insights'); }} />
              ) : null}
              <Button label="Cancel" tone="plain" disabled={busy} onPress={() => setMenu(false)} />
              {error ? <Message kind="error" title="Couldn’t sign out" detail={error} /> : null}
            </View>
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: colors.canvas },
  header: { maxWidth: 428, width: '100%', alignSelf: 'center', minHeight: 57, paddingHorizontal: 12,
    paddingTop: 8, paddingBottom: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 31, height: 31, borderRadius: 9, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  wordmark: { color: colors.ink, fontWeight: '800', fontSize: 23, letterSpacing: -1.5 },
  roleButton: { minHeight: 44, minWidth: 48, justifyContent: 'center', alignItems: 'flex-end' },
  action: { color: colors.accent, fontWeight: '700', fontSize: 13, textDecorationLine: 'underline' },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.md, backgroundColor: '#17312b73' },
  menu: { backgroundColor: colors.surface, width: '100%', maxWidth: 320, padding: space.md, borderRadius: radius.panel, gap: space.sm },
});

