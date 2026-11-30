import { Button, Message } from '@dorm/ui';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { accountsPageSize, getAccountsPage } from '../../../src/features/accounts-data';
import { AdminListingFilters, takenFilter, type ListingAvailability } from '../../../src/features/listings/admin-listing-filters';
import { ListingLoadMore } from '../../../src/features/listings/listing-load-more';
import { useDebouncedSearch } from '../../../src/features/listings/use-search-state';
import { AccountRow, AccountRowsSkeleton } from '../../../src/features/management-ui';
import { RoleGate } from '../../../src/features/role-gate';
import { Page } from '../../../src/layout';
import { usePagedResource } from '../../../src/use-paged-resource';

export default function Users() {
  return <RoleGate role="admin"><UserDirectory /></RoleGate>;
}

function UserDirectory() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [availability, setAvailability] = useState<ListingAvailability>('all');
  const search = useDebouncedSearch(text);
  const query = useMemo(() => ({ search, taken: takenFilter(availability) }), [search, availability]);
  const users = usePagedResource(query, getAccountsPage, accountsPageSize);
  const filtered = search || availability !== 'all';
  return (
    <Page narrow refresh={users.refresh} scrollKey={users.scrollKey} onEndReached={users.loadMore}>
      <AdminListingFilters label="Landlord name, dorm, or place" search={text} onSearch={setText}
        availability={availability} onAvailability={setAvailability} />
      {users.loading && <AccountRowsSkeleton label="Loading accounts" />}
      {users.error && <Message kind="error" title="Couldn’t load accounts" detail={users.error}
        action={<Button label="Try again" tone="secondary" onPress={users.reload} />} />}
      {users.data?.items.length === 0 && !users.error && <Message title={filtered ? 'No accounts match your search' : 'No registered accounts'} />}
      {users.data?.items.map((item) => <AccountRow key={item.id} account={item} onOpen={item.role === 'landlord'
        ? () => router.push({ pathname: '/admin/users/[id]', params: { id: item.id, q: search, availability } }) : undefined} />)}
      <ListingLoadMore page={users} noun="accounts" />
    </Page>
  );
}

