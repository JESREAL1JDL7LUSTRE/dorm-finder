import { Button, Copy, Heading, Message, space } from '@dorm/ui';
import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { View } from 'react-native';
import { ListingCarousel, ListingCarouselSkeleton, ListingRow, ListingRowsSkeleton } from '../src/features/listings/browse-ui';
import { isFeatured } from '../src/features/listings/featured';
import { ListingLoadMore } from '../src/features/listings/listing-load-more';
import { useListingPage } from '../src/features/listings/use-listing-page';
import { useFeaturedClock } from '../src/features/listings/use-featured-clock';
import { Page } from '../src/layout';
import { supabase } from '../src/supabase';

const recentQuery = { scope: 'public', collection: 'recent' } as const;
const featuredQuery = { scope: 'public', collection: 'featured' } as const;

export default function Explore() {
  const router = useRouter();
  const focused = useIsFocused();
  const featured = useListingPage(featuredQuery);
  const listings = useListingPage(recentQuery);
  const items = listings.data?.items ?? [];
  const loadedPicks = featured.data?.items ?? [];
  const now = useFeaturedClock(loadedPicks);
  const picks = loadedPicks.filter((listing) => isFeatured(listing, now));
  const expiredIds = loadedPicks.filter((listing) => !isFeatured(listing, now)).map(({ id }) => id).join(',');
  const reloadFeatured = useEffectEvent(featured.reload);
  useEffect(() => {
    if (expiredIds && focused) reloadFeatured();
  }, [expiredIds, focused]);
  const open = (id: string) => router.push({ pathname: '/listing/[id]', params: { id } });
  return (
    <Page narrow scrollKey={listings.scrollKey} onEndReached={listings.loadMore} refresh={{
      refreshing: featured.refresh.refreshing || listings.refresh.refreshing,
      onRefresh: () => { featured.refresh.onRefresh(); listings.refresh.onRefresh(); },
    }}>
      {!supabase && <Copy>Sample listings for preview.</Copy>}
      {(featured.loading || picks.length > 0 || featured.error) && (
        <View style={{ gap: space.sm }}>
          <Heading size="card">Featured</Heading>
          {featured.loading && <ListingCarouselSkeleton />}
          {featured.error && <Message kind="error" title="Couldn’t load featured listings" detail={featured.error}
            action={<Button label="Try again" tone="secondary" onPress={featured.reload} />} />}
          {picks.length > 0 && <ListingCarousel listings={picks} autoAdvance={focused} onOpen={open} onEndReached={featured.loadMore} />}
          <ListingLoadMore page={featured} />
        </View>
      )}
      <View style={{ gap: space.sm }}>
        <Heading size="card">Latest listings</Heading>
        {listings.loading && <ListingRowsSkeleton label="Loading recent listings" gap={space.sm} count={4} />}
        {listings.error && <Message kind="error" title="Couldn’t load latest listings" detail={listings.error}
          action={<Button label="Try again" tone="secondary" onPress={listings.reload} />} />}
        {listings.data?.items.length === 0 && !listings.error && <Message title="No listings published in the past 7 days" />}
        {items.map((item) => <ListingRow key={item.id} listing={item} onPress={() => open(item.id)} />)}
        <ListingLoadMore page={listings} />
      </View>
    </Page>
  );
}

