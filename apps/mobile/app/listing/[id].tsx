import { Button, Message } from '@dorm/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { getListing, recordListingEvent } from '../../src/features/listings/data';
import { BackButton } from '../../src/features/back-button';
import { ListingSummary, ListingSummarySkeleton } from '../../src/features/listings/summary';
import { Page } from '../../src/layout';
import { useResource } from '../../src/use-resource';

export default function PublicListing() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const record = useRef<string | undefined>(undefined);
  const load = useCallback(() => getListing(id, 'public'), [id]);
  const listing = useResource(load, { keepData: true });

  const found = listing.data?.id;
  useEffect(() => {
    if (found && record.current !== found) {
      record.current = found;
      void recordListingEvent(found, 'view');
    }
  }, [found]);

  return (
    <Page narrow refresh={listing.refresh}>
      <BackButton label="Back to previous page" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} />
      {listing.loading && <ListingSummarySkeleton label="Loading boarding house" />}
      {listing.error && <Message kind="error" title="Couldn’t load this listing" detail={listing.error}
        action={<Button label="Try again" tone="secondary" onPress={listing.reload} />} />}
      {listing.data === null && <Message title="Listing unavailable" detail="It may be awaiting review." />}
      {listing.data && <ListingSummary listing={listing.data} publicView />}
    </Page>
  );
}
