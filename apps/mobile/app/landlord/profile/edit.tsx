import { Button, Copy, Field, Heading, Message, colors, radius, space } from '@dorm/ui';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { emptyProfile, getProfile, socialFields, updateProfile, type PublicProfile } from '../../../src/features/accounts-data';
import { useAuth } from '../../../src/features/auth';
import { BackButton } from '../../../src/features/back-button';
import { RoleGate } from '../../../src/features/role-gate';
import { Page } from '../../../src/layout';
import { errorMessage } from '../../../src/supabase';
import { useResource } from '../../../src/use-resource';

export default function EditProfile() {
  return <RoleGate role="landlord" allowPending><ProfileEditor /></RoleGate>;
}

function ProfileEditor() {
  const router = useRouter();
  const user = useAuth().session!.user;
  const load = useCallback(() => getProfile(user.id), [user.id]);
  const profile = useResource(load);
  const back = () => router.dismissTo('/landlord/profile');
  return (
    <Page narrow>
      <BackButton label="Back to profile" onPress={back} />
      <Heading size="hero">Edit profile</Heading>
      {profile.error && <Message kind="error" title="Couldn’t load your profile" detail={profile.error}
        action={<Button label="Try again" tone="secondary" onPress={profile.reload} />} />}
      {(profile.loading || profile.data !== undefined) && <ProfileForm key={profile.loading ? 'loading' : user.id}
        owner={user.id} saved={profile.data ?? emptyProfile} loading={profile.loading} onSaved={back} />}
    </Page>
  );
}

function ProfileForm({ owner, saved, loading, onSaved }: {
  owner: string; saved: PublicProfile; loading: boolean; onSaved: () => void;
}) {
  const [draft, setDraft] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const change = (key: keyof PublicProfile) => (value: string) => setDraft((previous) => ({ ...previous, [key]: value }));
  async function save() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      await updateProfile(owner, draft);
      if (mounted.current) onSaved();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <View style={styles.panel}>
        <Heading size="card">Public contact details</Heading>
        <Copy>These details appear on your published listings. Share only contact details you have permission to publish.</Copy>
        <Field loading={loading} label="Display name" value={draft.display_name} maxLength={100}
          onChangeText={change('display_name')} editable={!busy} />
        <Field loading={loading} label="Public email" value={draft.public_email} autoCapitalize="none" keyboardType="email-address"
          onChangeText={change('public_email')} editable={!busy} />
        <Field loading={loading} label="Public phone" value={draft.public_phone} keyboardType="phone-pad"
          onChangeText={change('public_phone')} editable={!busy} />
      </View>
      <View style={styles.panel}>
        <Heading size="card">Social links</Heading>
        {socialFields.map(({ field, label }) => (
          <Field key={field} loading={loading} label={label + ' URL'} value={draft[field]} autoCapitalize="none" maxLength={500}
            keyboardType="url" onChangeText={change(field)} editable={!busy} />
        ))}
      </View>
      {error ? <Message kind="error" title="Couldn’t save profile" detail={error} /> : null}
      <Button label={busy ? 'Saving…' : 'Save profile'} disabled={loading || busy} onPress={() => void save()} />
    </>
  );
}

const styles = StyleSheet.create({
  panel: { gap: space.sm, padding: 14, borderRadius: radius.panel, borderWidth: 1,
    borderColor: colors.line, backgroundColor: colors.surface },
});

