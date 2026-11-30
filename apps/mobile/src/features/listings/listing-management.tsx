import { ButtonSkeleton, Copy, Heading, SkeletonBlock, colors, radius, space } from '@dorm/ui';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ListingState } from '../management-ui';
import type { Listing } from './listing';
import { TakenBadge } from './taken-badge';

export function ListingManagement({ listing, showAvailability = false, children }: {
  listing: Listing; showAvailability?: boolean; children?: ReactNode;
}) {
  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <Heading size="card" accessibilityLevel={2}>Listing status</Heading>
        <ListingState listing={listing} />
      </View>
      {showAvailability && listing.status === 'approved' ? (
        <View style={styles.row}>
          <Copy>Availability</Copy>
          {listing.is_taken ? <TakenBadge /> : <Copy>Available</Copy>}
        </View>
      ) : listing.is_taken && <TakenBadge />}
      {children}
    </View>
  );
}

export function ListingManagementSkeleton() {
  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <Heading size="card" accessibilityLevel={2}>Listing status</Heading>
        <SkeletonBlock width={72} height={20} cornerRadius={radius.pill} />
      </View>
      <View style={styles.actions}>
        <ButtonSkeleton stretch />
        <ButtonSkeleton stretch />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
    borderRadius: radius.panel, padding: space.sm, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
