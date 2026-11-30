import { Button, Copy, Message, Status } from '@dorm/ui';
import { useRouter } from 'expo-router';
import { ListingRow, ListingRowsSkeleton } from '../../src/features/listings/browse-ui';
import { ListingLoadMore } from '../../src/features/listings/listing-load-more';
import { useListingPage } from '../../src/features/listings/use-listing-page';
import { RoleGate } from '../../src/features/role-gate';
import { Page } from '../../src/layout';

const query = { scope: 'review' } as const;
export default function ReviewQueue() {
  return <RoleGate role="admin"><Queue /></RoleGate>;
}

function Queue() {
  const router = useRouter();
  const queue = useListingPage(query);
  return (
    <Page narrow refresh={queue.refresh} scrollKey={queue.scrollKey} onEndReached={queue.loadMore}>
      {queue.loading && <ListingRowsSkeleton label="Loading submissions" hidePrice showStatus gap={14} />}
      {queue.error && <Message kind="error" title="Couldn’t load the review queue" detail={queue.error}
        action={<Button label="Try again" tone="secondary" onPress={queue.reload} />} />}
      {queue.data?.items.length === 0 && <Message title="Nothing awaiting review" />}
      {queue.data?.items.map((item) => <ListingRow key={item.id} listing={item} hidePrice
        onPress={() => router.push({ pathname: '/admin/[id]', params: { id: item.id } })}>
        {item.pendingEdit ? <Copy>Edit in review</Copy> : <Status status="pending" />}
      </ListingRow>)}
      <ListingLoadMore page={queue} />
    </Page>
  );
}

