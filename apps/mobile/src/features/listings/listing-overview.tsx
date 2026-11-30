import Feather from '@expo/vector-icons/Feather';
import { Heading, SkeletonBlock, SkeletonLine, colors, radius, space } from '@dorm/ui';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { priceLabel, type Listing } from './listing';
import { TakenBadge } from './taken-badge';

export type OverviewLayout = 'location-rent' | 'title-rent' | 'rent-strip';

export function ListingOverview({ listing, layout, titleLevel = 1, identityOnly = false }: {
  listing: Pick<Listing, 'title' | 'address' | 'monthly_rent' | 'description' | 'is_taken'>;
  layout: OverviewLayout; titleLevel?: 1 | 3; identityOnly?: boolean;
}) {
  const rent = priceLabel(listing.monthly_rent);
  const rentBesideTitle = layout === 'title-rent' && Boolean(rent);
  const rentInStrip = layout === 'rent-strip' && Boolean(rent);
  const price = rent ? <Text style={styles.price}>{rent}</Text> : null;
  const heading = <Heading size={rentBesideTitle ? 'section' : 'hero'} accessibilityLevel={titleLevel}>{listing.title}</Heading>;

  return (
    <View style={styles.overview} testID={'listing-overview-' + layout}>
      {rentBesideTitle ? (
        <View style={styles.row}>
          <View style={styles.title}>{heading}</View>
          {price}
        </View>
      ) : heading}
      {(listing.address || (rent && layout === 'location-rent')) ? (
        <View style={styles.row}>
          {listing.address ? (
            <View style={styles.place}>
              <Feather name="map-pin" size={15} color={colors.muted} aria-hidden />
              <Text style={styles.address}>{listing.address}</Text>
            </View>
          ) : null}
          {layout === 'location-rent' && price}
        </View>
      ) : null}
      {!identityOnly && listing.description ? <Text style={styles.description}>{listing.description}</Text> : null}
      {!identityOnly && listing.is_taken && <TakenBadge />}
      {rentInStrip && (
        <View style={styles.rentStrip}>
          <Feather name="tag" size={17} color={colors.accent} aria-hidden />
          {price}
        </View>
      )}
    </View>
  );
}

export function ListingOverviewSkeleton({ identityOnly = false }: { identityOnly?: boolean }) {
  const { width } = useWindowDimensions();
  return (
    <View style={styles.overview}>
      <SkeletonLine width="79%" lineHeight={width < 360 ? 35 : width < 480 ? 34 : 49} />
      <View style={styles.row}>
        <View style={styles.place}>
          <SkeletonBlock width={15} height={15} cornerRadius={radius.pill} />
          <SkeletonLine width={105} lineHeight={19} />
        </View>
        <SkeletonLine width={115} lineHeight={23} />
      </View>
      {!identityOnly && <SkeletonLine width="89%" lineHeight={21} />}
    </View>
  );
}

const styles = StyleSheet.create({
  overview: { gap: space.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.xs },
  title: { flexGrow: 1, flexShrink: 1, flexBasis: 152, minWidth: 0 },
  place: { flexDirection: 'row', alignItems: 'center', flexGrow: 1, flexShrink: 1, flexBasis: 130, minWidth: 0, gap: space.xs },
  address: { flexShrink: 1, color: colors.muted, fontSize: 13, lineHeight: 19 },
  price: { color: colors.accent, fontWeight: '800', fontSize: 17, lineHeight: 23, fontVariant: ['tabular-nums'], flexShrink: 1 },
  description: { color: colors.ink, fontSize: 14, lineHeight: 21 },
  rentStrip: { flexDirection: 'row', alignItems: 'center', gap: space.xs,
    backgroundColor: colors.soft, borderRadius: radius.control, paddingHorizontal: space.sm, paddingVertical: space.xs },
});
