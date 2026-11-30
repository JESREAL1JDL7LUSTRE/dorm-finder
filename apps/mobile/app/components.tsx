import { Button, Copy, Field, Heading, ListingCard, ListingCardSkeleton, MapMarker, Message, PhotoGallery, Status, colors, radius, space } from '@dorm/ui';
import { useIsFocused, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { demoListings } from '../src/features/listings/demo';
import { ListingMap } from '../src/features/listings/listing-map';
import { NavigationGallery } from '../src/features/navigation-gallery';
import { BackButton } from '../src/features/back-button';
import { ListingCarousel, ListingRowsSkeleton } from '../src/features/listings/browse-ui';
import { Metrics, ViewsChart } from '../src/features/analytics-ui';
import { Page } from '../src/layout';

const room = require('../assets/sunlit.jpg');
const otherRoom = require('../assets/garden.jpg');

export default function ComponentGallery() {
  const router = useRouter();
  const focused = useIsFocused();
  const [title, setTitle] = useState('');
  const [preview, setPreview] = useState(false);
  return (
    <Page narrow>
      <BackButton label="Back to explore" onPress={() => router.dismissTo('/')} />
      <Heading size="hero" accessibilityLevel={1}>Component gallery</Heading>
      <NavigationGallery />
      <Button label="Preview listing detail layouts" tone="secondary" onPress={() => router.push('/components/listing-layouts')} />
      <Heading>Typography and color</Heading>
      <Heading size="card">A bright room near campus</Heading>
      <Copy>Use clear labels, readable contrast, and one accent for the primary action.</Copy>
      <View style={styles.swatches}>
        {Object.entries(colors).map(([token, color]) => (
          <View key={token} style={styles.swatchItem}>
            <View style={[styles.swatch, { backgroundColor: color }]} />
            <Text style={styles.token}>{token}</Text>
          </View>
        ))}
      </View>
      <Heading>Controls</Heading>
      <Field label="Listing name" value={title} onChangeText={setTitle} placeholder="e.g. Sunlit Room near UP" />
      <Field label="Facebook link" value="example.com" editable={false} error="Enter a valid Facebook link." />
      <View style={styles.row}>
        <Button label="Preview card" onPress={() => setPreview(!preview)} />
        <Button label="Secondary" tone="secondary" onPress={() => setPreview(false)} />
        <Button label="Disabled" disabled onPress={() => {}} />
      </View>
      {preview && <Message title={title.trim() || 'Sunlit Room near UP'} detail="This is how the preview action gives feedback." />}
      <Heading>Listings and media</Heading>
      <ListingCard title="Sunlit Room near UP" location="Diliman, Quezon City" price="₱6,500 / month"
        image={room} onPress={() => setPreview(!preview)} />
      <PhotoGallery title="Sample listing" photos={[room, otherRoom]} autoAdvance={focused} />
      <View style={styles.row}><MapMarker /><Status status="pending" /><Status status="approved" /><Status status="rejected" /></View>
      <Heading>Boarding house map</Heading>
      <ListingMap listings={demoListings} height={280} />
      <Heading>Featured listings</Heading>
      <ListingCarousel listings={demoListings} onOpen={(id) => setTitle(demoListings.find((item) => item.id === id)?.title ?? '')} />
      <Heading>Analytics</Heading>
      <Metrics items={[{ label: 'Views (30 days)', value: 186 }, { label: 'Contact actions', value: 24 }]} />
      <ViewsChart title="Views this week" days={['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label, index) => ({
        day: label, label, views: [3, 6, 4, 8, 6, 10, 14][index],
      }))} />
      <Heading>Application states</Heading>
      <ListingCardSkeleton label="Loading featured listing" />
      <ListingRowsSkeleton label="Loading boarding house rows" count={2} />
      <Message title="No listings yet" detail="Approved boarding houses will appear here." />
      <Message kind="error" title="Listings couldn’t load" detail="Check your connection and try again."
        action={<Button label="Try again" tone="secondary" onPress={() => setPreview(true)} />} />
    </Page>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  swatchItem: { width: 58, gap: space.xs },
  swatch: { height: 36, borderRadius: radius.control, borderColor: colors.line, borderWidth: 1 },
  token: { color: colors.ink, fontSize: 12 },
});

