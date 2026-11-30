import Feather from '@expo/vector-icons/Feather';
import { Button, Message, colors, radius, space } from '@dorm/ui';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAuth } from '../../src/features/auth';
import { ListingLoadMore } from '../../src/features/listings/listing-load-more';
import { useListingPage } from '../../src/features/listings/use-listing-page';
import { ListingRow, ListingRowsSkeleton } from '../../src/features/listings/browse-ui';
import { ListingState } from '../../src/features/management-ui';
import { RoleGate } from '../../src/features/role-gate';
import { Page } from '../../src/layout';
import { useNavClearance } from '../../src/features/roles';

const addButtonSize = 52;

export default function Landlord() {
  return <RoleGate role="landlord"><MyListings /></RoleGate>;
}

function MyListings() {
  const router = useRouter();
  const owner = useAuth().session?.user.id;
  const query = useMemo(() => ({ scope: 'mine' as const, ownerId: owner ?? '' }), [owner]);
  const listings = useListingPage(query);
  const bottom = useNavClearance() + space.xl;

  return (
    <View style={styles.screen}>
      <Page narrow refresh={listings.refresh} extraBottomPadding={addButtonSize + space.xl}
        scrollKey={listings.scrollKey} onEndReached={listings.loadMore}>
        {listings.loading && <ListingRowsSkeleton label="Loading your listings" hidePrice showStatus gap={14} count={5} />}
        {listings.error && <Message kind="error" title="Couldn’t load your listings" detail={listings.error}
          action={<Button label="Try again" tone="secondary" onPress={listings.reload} />} />}
        {listings.data?.items.length === 0 && <Message title="No listings yet" detail="Add a boarding house with the plus button." />}
        {listings.data?.items.map((listing) => (
          <ListingRow key={listing.id} listing={listing} hidePrice
            onPress={() => router.push({ pathname: '/landlord/[id]', params: { id: listing.id } })}>
            <ListingState listing={listing} />
          </ListingRow>
        ))}
        <ListingLoadMore page={listings} />
      </Page>
      <Pressable accessibilityRole="button" accessibilityLabel="Add a boarding house"
        onPress={() => router.push('/landlord/new')} style={({ pressed }) => [styles.add, { bottom }, pressed && styles.pressed]}>
        <Feather name="plus" size={25} color={colors.surface} aria-hidden />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 428, alignSelf: 'center' },
  add: { position: 'absolute', right: space.md, width: addButtonSize, height: addButtonSize, borderRadius: radius.pill,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent, zIndex: 2,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 7, elevation: 5 },
  pressed: { opacity: 0.7 },
});
