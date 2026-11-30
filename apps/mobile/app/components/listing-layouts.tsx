import { Button, Copy, Heading, ListingCard, colors, radius, space, type ListingCardLayout } from '@dorm/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { emptyProfile } from '../../src/features/accounts-data';
import { BackButton } from '../../src/features/back-button';
import { ContactCard, type ContactLayout } from '../../src/features/listings/contact-card';
import { demoListings } from '../../src/features/listings/demo';
import { ListingOverview, type OverviewLayout } from '../../src/features/listings/listing-overview';
import { availableSocials } from '../../src/features/social-links';
import { Page } from '../../src/layout';

const contactLayouts: { id: ContactLayout; name: string }[] = [
  { id: 'split', name: 'Split' },
  { id: 'icons', name: 'Icon bar' },
  { id: 'rows', name: 'Contact rows' },
];
const overviewLayouts: { id: OverviewLayout; name: string }[] = [
  { id: 'location-rent', name: 'Location and rent' },
  { id: 'title-rent', name: 'Title and rent' },
  { id: 'rent-strip', name: 'Rent strip' },
];
const sampleListing = demoListings[0];
const featuredLayouts: { id: ListingCardLayout; name: string }[] = [
  { id: 'location-rent', name: 'Location and rent' },
  { id: 'title-rent', name: 'Title and rent' },
  { id: 'rent-strip', name: 'Rent strip' },
];
const featuredPhoto = require('../../assets/corner.jpg');
const socials = availableSocials({
  ...emptyProfile,
  facebook_url: 'https://www.facebook.com/marareyes.stays',
  instagram_url: 'https://instagram.com/marareyes.rooms',
  messenger_url: 'https://m.me/marareyes.stays',
});
const previewLabels = {
  call: 'Call landlord', email: 'Email landlord', facebook: 'Open on Facebook', social: 'Open social profile',
};

export default function ListingLayouts() {
  const router = useRouter();
  const { preview } = useLocalSearchParams<{ preview?: string }>();
  const [section, setSection] = useState<'overview' | 'contact' | 'featured'>(preview === 'featured' ? 'featured' : 'overview');
  const [previewAction, setPreviewAction] = useState('');

  return (
    <Page narrow>
      <BackButton label="Back to component gallery" onPress={() => router.dismissTo('/components')} />
      <Heading size="hero">Listing detail layouts</Heading>
      <View style={styles.controls}>
        <Button stretch label="Overview" tone={section === 'overview' ? 'primary' : 'secondary'} onPress={() => setSection('overview')} />
        <Button stretch label="Contact" tone={section === 'contact' ? 'primary' : 'secondary'} onPress={() => setSection('contact')} />
        <Button stretch label="Featured cards" tone={section === 'featured' ? 'primary' : 'secondary'} onPress={() => setSection('featured')} />
      </View>
      {section === 'overview' ? overviewLayouts.map(({ id, name }) => (
        <View key={id} style={styles.option}>
          <Heading size="card" accessibilityLevel={2}>{name}</Heading>
          <View style={styles.preview}><ListingOverview layout={id} listing={sampleListing} titleLevel={3} /></View>
        </View>
      )) : section === 'featured' ? (
        <>
          {featuredLayouts.map(({ id, name }) => (
            <View key={id} style={styles.option}>
              <Heading size="card" accessibilityLevel={2}>{name}</Heading>
              <ListingCard layout={id} title="UP Village Shared Room" location="UP Village, Quezon City"
                price="₱3,900 / month" image={featuredPhoto} onPress={() => setPreviewAction('Previewed ' + name + '.')} />
            </View>
          ))}
          {previewAction ? <View accessibilityLiveRegion="polite"><Copy>{previewAction}</Copy></View> : null}
        </>
      ) : (
        <>
          {contactLayouts.map(({ id, name }) => (
            <View key={id} style={styles.option}>
              <Heading size="card" accessibilityLevel={2}>{name}</Heading>
              <ContactCard layout={id} name="Mara Reyes" phone="+63 900 000 0000" email="mara@example.com" socials={socials}
                onOpen={(_, action) => setPreviewAction('Previewed “' + previewLabels[action] + '”.')} />
            </View>
          ))}
          {previewAction && <View accessibilityLiveRegion="polite"><Copy>{previewAction}</Copy></View>}
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  option: { gap: space.xs },
  preview: { borderRadius: radius.panel, backgroundColor: colors.canvas, borderColor: colors.line,
    borderWidth: 1, padding: space.sm },
});
