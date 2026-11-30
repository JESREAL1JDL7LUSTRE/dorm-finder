import { Button, Copy, Heading, PhotoGallery, PhotoGallerySkeleton, Skeleton, SkeletonBlock, SkeletonLine, radius, space } from '@dorm/ui';
import { useIsFocused } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { ContactCard, ContactCardSkeleton } from './contact-card';
import { recordListingEvent, type EventKind } from './data';
import { ListingManagementSkeleton } from './listing-management';
import { ListingOverview, ListingOverviewSkeleton } from './listing-overview';
import { mapLink, type Listing } from './listing';
import LocationMap from './location-map';
import { availableSocials } from '../social-links';

const locationHeight = 250;

export function ListingSummary({ listing, publicView = false, management }: {
  listing: Listing; publicView?: boolean; management?: ReactNode;
}) {
  const focused = useIsFocused();
  const [error, setError] = useState('');
  const profile = listing.profile;
  const phone = listing.phone || profile?.public_phone;
  const email = listing.email || profile?.public_email;
  const name = listing.contact_name || profile?.display_name;
  const socials = availableSocials(profile, listing.facebook_url);
  async function open(url: string, kind: EventKind) {
    setError('');
    try {
      await Linking.openURL(url);
      if (publicView) void recordListingEvent(listing.id, kind);
    } catch {
      setError('This link couldn’t open. Check whether an app is available to handle it.');
    }
  }
  return (
    <>
      {management && <>
        <ListingOverview listing={listing} layout="location-rent" identityOnly />
        {management}
      </>}
      <PhotoGallery key={listing.id} title={listing.title} photos={listing.photos} autoAdvance={focused} />
      {management ? (listing.description ? <Copy>{listing.description}</Copy> : null)
        : <ListingOverview listing={listing} layout="location-rent" />}
      <ContactCard name={name} phone={phone} email={email} socials={socials} layout="split"
        onOpen={(url, action) => void open(url, action === 'facebook' ? 'facebook' : 'contact')} error={error} />
      <View style={styles.section}>
        <Heading accessibilityLevel={2}>Location</Heading>
        <LocationMap key={listing.id} point={listing} height={locationHeight} />
        <Button label="Open in Maps" tone="secondary" onPress={() => void open(mapLink(listing.latitude, listing.longitude), 'map')} />
      </View>
    </>
  );
}

export function ListingSummarySkeleton({ label, managed = false }: { label: string; managed?: boolean }) {
  return (
    <>
      <Skeleton label={label} gap={14}>
        {managed && <><ListingOverviewSkeleton identityOnly /><ListingManagementSkeleton /></>}
        <PhotoGallerySkeleton />
        {managed ? <SkeletonLine width="89%" lineHeight={21} /> : <ListingOverviewSkeleton />}
        <ContactCardSkeleton />
      </Skeleton>
      <View style={styles.section}>
        <Heading accessibilityLevel={2}>Location</Heading>
        <SkeletonBlock height={locationHeight} cornerRadius={radius.panel} />
        <Button label="Open in Maps" tone="secondary" disabled onPress={() => {}} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
});
