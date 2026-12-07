import { Button, Copy, Heading, Message, space } from '@dorm/ui';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { BackButton } from '../src/features/back-button';
import { privacyEmail, privacyOperator } from '../src/features/privacy-data';
import { setBlockedOwners, setUsageEnabled, usePrivacyPreferences } from '../src/features/privacy-preferences';
import { Page } from '../src/layout';

export default function Privacy() {
  const router = useRouter();
  const { ready, usageEnabled, blockedOwners } = usePrivacyPreferences();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(change: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await change();
    } catch {
      setError('Your device couldn’t save this preference. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page narrow>
      <Stack.Screen options={{ title: 'Privacy notice | DormDito' }} />
      <BackButton label="Back to previous page" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} />
      <Heading accessibilityLevel={1} size="hero">Privacy notice</Heading>
      <Copy>DormDito is operated by {privacyOperator}. This notice explains what happens to your information when you browse or post a boarding house.</Copy>
      <View style={{ gap: space.xs }}>
        <Heading accessibilityLevel={2}>Your choices</Heading>
        <Copy>Optional usage statistics start off. If you are 18 or older, you can share app opens, listing activity, and a random device identifier to help us understand how DormDito is used.</Copy>
        <Button tone="secondary" disabled={!ready || busy} label={usageEnabled ? 'Turn off usage statistics' : 'I’m 18 or older and want to share usage statistics'}
          onPress={() => void save(() => setUsageEnabled(!usageEnabled))} />
        {blockedOwners.length > 0 && <Button tone="secondary" disabled={busy} label="Unblock all landlords on this device"
          onPress={() => void save(() => setBlockedOwners([]))} />}
      </View>
      <View style={{ gap: space.xs }}>
        <Heading accessibilityLevel={2}>Browsing and maps</Heading>
        <Copy>You can browse without an account or location permission. If you choose nearby results, we send approximate coordinates to Supabase to find listings around you. Search requests go to Supabase and recent searches are saved on your device. Your map provider may receive the map area and network information. DormDito uses OpenStreetMap on web and device map services on mobile.</Copy>
        <Copy>Contact and directions actions open your dialer, email, map, or the social service you select. Those services handle what you do there under their own policies.</Copy>
      </View>
      <View style={{ gap: space.xs }}>
        <Heading accessibilityLevel={2}>Accounts, listings, and reports</Heading>
        <Copy>Supabase hosts accounts, listings, photos, and reports. We use your sign-in email and credentials to provide your account. Admins review submitted listings and can see account information needed for moderation. The display name, contact methods, photos, address, and map pin you provide for a published listing are public. Anyone who can browse them can also copy them.</Copy>
        <Copy>We use listing reports to investigate scams, privacy concerns, copyright complaints, and other rule violations. Reports are visible to the moderation team. Please leave out passwords, identity documents, and unrelated personal information.</Copy>
      </View>
      <View style={{ gap: space.xs }}>
        <Heading accessibilityLevel={2}>Retention and your rights</Heading>
        <Copy>Raw usage events and resolved reports are scheduled for deletion after 90 days. Open reports are kept while we investigate. Deleting a landlord account removes its account, listings, public profile, and uploaded listing photos from the live service. Backup copies may remain until they expire. We may keep information where required by law.</Copy>
        <Copy>You can ask to access, correct, or remove your personal information or object to its use. Email {privacyEmail} for privacy requests, including requests about a child’s information. You can also contact the Philippine National Privacy Commission.</Copy>
        <Button label="Email privacy contact" tone="secondary" onPress={() => void Linking.openURL('mailto:' + privacyEmail)
          .catch(() => setError('Your email app couldn’t open. You can copy the address above.'))} />
      </View>
      {error ? <Message kind="error" title={error} /> : null}
    </Page>
  );
}
