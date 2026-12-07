import { Copy, Heading } from '@dorm/ui';
import { Stack, useRouter } from 'expo-router';
import { BackButton } from '../src/features/back-button';
import { privacyEmail } from '../src/features/privacy-data';
import { Page } from '../src/layout';

export default function ListingRules() {
  const router = useRouter();
  return (
    <Page narrow>
      <Stack.Screen options={{ title: 'Listing rules | DormDito' }} />
      <BackButton label="Back to previous page" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} />
      <Heading accessibilityLevel={1} size="hero">Listing rules</Heading>
      <Copy>Only list a boarding house you manage or have permission to advertise. Keep its location, rent, availability, and contact details accurate.</Copy>
      <Copy>Use photos you own or have permission to publish. Keep identity documents, private contact details, and images of people who haven’t agreed to appear out of your listings.</Copy>
      <Copy>Scams, impersonation, harassment, discriminatory or abusive content, and illegal offers are prohibited. DormDito can reject or remove listings and suspend accounts that violate these rules.</Copy>
      <Copy>Use Report listing on the listing page or email {privacyEmail} to flag content.</Copy>
    </Page>
  );
}
