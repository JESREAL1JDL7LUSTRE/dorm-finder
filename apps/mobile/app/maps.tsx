import { Button, Copy, Message } from '@dorm/ui';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Listing } from '../src/features/listings/listing';
import { ListingMap } from '../src/features/listings/listing-map';
import { ListingLoadMore } from '../src/features/listings/listing-load-more';
import type { Coordinates, MapBounds } from '../src/features/listings/map-pins';
import { useListingPage } from '../src/features/listings/use-listing-page';
import { useMapLocation } from '../src/features/listings/use-map-location';
import { useDebouncedSearch } from '../src/features/listings/use-search-state';
import { Page } from '../src/layout';
import { supabase } from '../src/supabase';

const emptyListings: Listing[] = [];

export default function Maps() {
  const router = useRouter();
  const location = useMapLocation();
  const [query, setQuery] = useState('');
  const origin = location.position;
  const [viewport, setViewport] = useState<MapBounds>();
  const [area, setArea] = useState<{ bounds: MapBounds; origin?: Coordinates }>();
  const onBoundsChange = useCallback((next: MapBounds) => {
    setViewport((previous) => previous?.south === next.south && previous.north === next.north &&
      previous.west === next.west && previous.east === next.east ? previous : next);
  }, []);
  useEffect(() => {
    if (!viewport) return;
    const timer = setTimeout(() => setArea({ bounds: viewport, origin }), 200);
    return () => clearTimeout(timer);
  }, [viewport, origin]);
  const search = useDebouncedSearch(query);
  const filters = useMemo(() => ({ scope: 'public' as const, search, ...area }), [search, area]);
  const listings = useListingPage(filters, Boolean(area));
  const notice = listings.error ? (
    <Message kind="error" title="Couldn’t load map listings" detail={listings.error}
      action={<Button label="Try again" tone="secondary" onPress={listings.reload} />} />
  ) : !supabase ? <Copy>Sample listings for preview.</Copy> : undefined;

  return (
    <Page narrow fullBleed>
      <ListingMap listings={listings.data?.items ?? emptyListings} loading={!area || listings.loading}
        refresh={listings.refresh} notice={notice} location={location} fill
        search={{ value: query, onChange: setQuery }}
        onBoundsChange={onBoundsChange}
        paging={{ scrollKey: listings.scrollKey, onEndReached: listings.loadMore, footer: <ListingLoadMore page={listings} /> }}
        onOpen={(id) => router.push({ pathname: '/listing/[id]', params: { id, source: 'maps' } })} />
    </Page>
  );
}

