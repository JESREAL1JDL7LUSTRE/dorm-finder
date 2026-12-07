import { Button, Copy, Heading, Message, Skeleton, SkeletonBlock, colors, radius, space } from '@dorm/ui';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { emptyProfile, getProfile, socialFields } from '../../src/features/accounts-data';
import { useAuth } from '../../src/features/auth';
import { AccountRow, AccountRowsSkeleton } from '../../src/features/management-ui';
import { RoleGate } from '../../src/features/role-gate';
import { Page } from '../../src/layout';
import { useResource } from '../../src/use-resource';

export default function Profile() {
  return <RoleGate role="landlord" allowPending><LandlordProfile /></RoleGate>;
}

function LandlordProfile() {
  const router = useRouter();
  const { session, active, pending } = useAuth();
  const user = session!.user;
  const load = useCallback(() => getProfile(user.id), [user.id]);
  const profile = useResource(load, { keepData: true });
  const contacts = profile.data ?? emptyProfile;

  return (
    <Page narrow refresh={profile.refresh}>
      {profile.loading ? <AccountRowsSkeleton label="Loading landlord profile" count={1} profile /> :
        <AccountRow account={{ id: user.id, role: 'landlord', active, pending_approval: pending, has_verified_listing: false, email: user.email ?? '',
          display_name: contacts.display_name || 'Landlord account', listings: 0 }} profile />}
      {profile.error && <Message kind="error" title="Couldn’t load your profile" detail={profile.error}
        action={<Button label="Try again" tone="secondary" onPress={profile.reload} />} />}
      <View style={styles.panel}>
        <Heading size="card">Public contact details</Heading>
        <Copy>Email</Copy>
        {profile.loading ? <Skeleton label="Loading email"><SkeletonBlock width="55%" height={18} /></Skeleton>
          : <Text style={styles.value}>{contacts.public_email || '—'}</Text>}
        <Copy>Phone</Copy>
        {profile.loading ? <Skeleton label="Loading phone number"><SkeletonBlock width="48%" height={18} /></Skeleton>
          : <Text style={styles.value}>{contacts.public_phone || '—'}</Text>}
      </View>
      <View style={styles.panel}>
        <Heading size="card">Social links</Heading>
        <Copy>Added socials appear on your listing details card.</Copy>
        {socialFields.map(({ field, label }) => (
          <View key={field} style={{ gap: 3 }}>
            <Copy>{label}</Copy>
            {profile.loading ? <Skeleton label={'Loading ' + label}><SkeletonBlock width="70%" height={18} /></Skeleton>
              : <Text style={styles.value}>{contacts[field] || '—'}</Text>}
          </View>
        ))}
      </View>
      <View style={styles.panel}>
        <Heading size="card">Listing page</Heading>
        <Copy>Contacts and socials appear on your listings.</Copy>
        <View style={styles.actions}>
          <Button stretch label="View my listings" tone="secondary" onPress={() => router.dismissTo('/landlord')} />
          <Button stretch label="Edit profile" tone="secondary" onPress={() => router.push('/landlord/profile/edit')} />
        </View>
      </View>
      <Button label="Delete my account" tone="plain" onPress={() => router.push('/delete-account')} />
    </Page>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 10, padding: 14, borderRadius: radius.panel, borderWidth: 1,
    borderColor: colors.line, backgroundColor: colors.surface },
  value: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});

