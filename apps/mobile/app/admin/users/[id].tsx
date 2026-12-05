import { Button, ButtonSkeleton, Copy, Heading, Message, Skeleton, SkeletonBlock, SkeletonLine, colors, radius, space } from '@dorm/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { approveLandlord, getManagedAccount, getProfile, setLandlordActive, type ManagedAccount, type PublicProfile } from '../../../src/features/accounts-data';
import { BackButton } from '../../../src/features/back-button';
import { AdminListingFilters, readListingAvailability, takenFilter } from '../../../src/features/listings/admin-listing-filters';
import { ListingRow, ListingRowPlaceholder } from '../../../src/features/listings/browse-ui';
import { setListingHidden, type ListingQuery } from '../../../src/features/listings/data';
import type { Listing } from '../../../src/features/listings/listing';
import { ListingLoadMore } from '../../../src/features/listings/listing-load-more';
import { useListingPage } from '../../../src/features/listings/use-listing-page';
import { useDebouncedSearch } from '../../../src/features/listings/use-search-state';
import { AccountAvatar, ConfirmationDialog, ListingState, listingVisibilityConfirmation, type Confirmation } from '../../../src/features/management-ui';
import { RoleGate } from '../../../src/features/role-gate';
import { availableSocials, SocialLinks } from '../../../src/features/social-links';
import { Page } from '../../../src/layout';
import { errorMessage } from '../../../src/supabase';
import { useResource } from '../../../src/use-resource';

export default function ManageAccount() {
  return <RoleGate role="admin"><AccountDetail /></RoleGate>;
}

function AccountDetail() {
  const router = useRouter();
  const { id, q, availability: initialAvailability } = useLocalSearchParams<{ id: string; q?: string; availability?: string }>();
  const [text, setText] = useState(typeof q === 'string' ? q : '');
  const [availability, setAvailability] = useState(() => readListingAvailability(initialAvailability));
  const search = useDebouncedSearch(text);
  const load = useCallback(async () => {
    const account = await getManagedAccount(id);
    if (account?.role !== 'landlord') return null;
    return { account, profile: await getProfile(id) };
  }, [id]);
  const resource = useResource(load, { keepData: true });
  const account = resource.data?.account;
  const query = useMemo<ListingQuery>(() => ({ scope: 'managed', ownerId: id, search, taken: takenFilter(availability) }), [id, search, availability]);
  const listings = useListingPage(query, Boolean(account));
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const saving = useRef(false);

  async function mutate(apply: () => void, rollback: () => void, write: () => Promise<void>, reload: () => void) {
    if (saving.current) return;
    saving.current = true;
    setConfirmation(null);
    setBusy(true);
    setFailure('');
    apply();
    try {
      await write();
      reload();
    } catch (error) {
      rollback();
      setFailure(errorMessage(error));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function confirmAccount() {
    const previous = resource.data;
    if (!previous || (previous.account.pending_approval && !previous.account.has_verified_listing)) return;
    const pending = previous.account.pending_approval;
    const active = !previous.account.active;
    const label = pending ? 'Approve' : active ? 'Reactivate' : 'Deactivate';
    setConfirmation({
      title: label + ' ' + previous.account.display_name + '?', label, danger: !active,
      detail: pending ? 'The verification listing will become public and the landlord can submit more listings.'
        : active ? 'Previously published listings will become visible unless they were individually deactivated.'
        : 'The landlord loses access to their workspace and their listings disappear from public browsing.',
      onConfirm: () => void mutate(
        () => resource.update({ ...previous, account: { ...previous.account, active, pending_approval: false } }),
        () => resource.update(previous),
        () => pending ? approveLandlord(id) : setLandlordActive(id, active),
        resource.reload,
      ),
    });
  }

  function confirmListing(listing: Listing) {
    setConfirmation(listingVisibilityConfirmation(listing, (hidden) => {
      void mutate(
        () => listings.updateItem(listing.id, (item) => ({ ...item, hidden_at: hidden ? new Date().toISOString() : null })),
        () => listings.updateItem(listing.id, (item) => ({ ...item, hidden_at: listing.hidden_at })),
        () => setListingHidden(listing.id, hidden),
        listings.reload,
      );
    }));
  }

  return (
    <Page narrow scrollKey={listings.scrollKey} onEndReached={account && !busy ? listings.loadMore : undefined}
      refresh={busy ? undefined : {
      refreshing: resource.refresh.refreshing || listings.refresh.refreshing,
      onRefresh: () => { resource.refresh.onRefresh(); listings.refresh.onRefresh(); },
    }}>
      <BackButton label="Back to users" onPress={() => router.dismissTo('/admin/users')} />
      <Heading accessibilityLevel={1}>Landlord account</Heading>
      {resource.loading && (
        <Skeleton label="Loading landlord account">
          <View style={styles.card}>
            <View style={styles.identity}>
              <SkeletonBlock width={52} height={52} cornerRadius={radius.pill} />
              <View style={styles.identityText}>
                <SkeletonLine width="55%" lineHeight={25} />
                <SkeletonLine width="70%" />
              </View>
            </View>
            <View style={styles.accountDetails}>
              <SkeletonBlock width={44} height={19} cornerRadius={radius.pill} />
              <SkeletonLine width={56} />
            </View>
            <View style={styles.accountActions}>
              <SkeletonBlock width={44} height={44} cornerRadius={radius.control} />
              <View style={styles.manage}><SkeletonBlock width={155} height={48} cornerRadius={radius.control} /></View>
            </View>
          </View>
        </Skeleton>
      )}
      {resource.error && <Message kind="error" title="Couldn’t load this account" detail={resource.error}
        action={<Button label="Try again" tone="secondary" onPress={resource.reload} />} />}
      {resource.data === null && <Message title="Landlord account unavailable" />}
      {failure ? <Message kind="error" title="Couldn’t save the change" detail={failure} /> : null}
      {account && (
        <AccountCard account={account} profile={resource.data?.profile} busy={busy} onManage={confirmAccount}
          onOpenSocial={(url) => void Linking.openURL(url).catch(() => setFailure('Couldn’t open this social link.'))} />
      )}
      {account?.pending_approval && !account.has_verified_listing && (
        <Message title="Verification listing required"
          detail={account.listings === 0 ? 'This landlord has yet to add a listing.' : 'Approve the boarding house in the Review tab before approving the account.'}
          action={account.listings > 0 ? <Button label="Open review queue" tone="secondary" onPress={() => router.push('/admin/review')} /> : undefined} />
      )}
      <Heading>Listings</Heading>
      {account && <AdminListingFilters label="Dorm name or place" search={text} onSearch={setText}
        availability={availability} onAvailability={setAvailability} />}
      {(resource.loading || (account && listings.loading)) && (
        <Skeleton label="Loading landlord listings" gap={14}>
          {[0, 1].map((index) => (
            <View key={index} style={styles.listing}>
              <ListingRowPlaceholder showStatus />
              <ButtonSkeleton />
            </View>
          ))}
        </Skeleton>
      )}
      {account && listings.error && <Message kind="error" title="Couldn’t load listings" detail={listings.error}
        action={<Button label="Try again" tone="secondary" onPress={listings.reload} />} />}
      {account && listings.data?.items.length === 0 && !listings.error &&
        <Message title={search || availability !== 'all' ? 'No listings match your filters' : 'This landlord has no listings yet'} />}
      {account && listings.data?.items.map((listing) => (
        <View key={listing.id} style={styles.listing}>
          <ListingRow listing={listing} onPress={() => router.push({ pathname: '/admin/users/listing/[id]', params: { id: listing.id } })}>
            <ListingState listing={listing} />
          </ListingRow>
          <Button label={listing.hidden_at ? 'Reactivate listing' : 'Deactivate listing'} tone="secondary" disabled={busy}
            onPress={() => confirmListing(listing)} />
        </View>
      ))}
      {account && <ListingLoadMore page={listings} />}
      <ConfirmationDialog value={confirmation} onCancel={() => setConfirmation(null)} />
    </Page>
  );
}

function AccountCard({ account, profile, busy, onManage, onOpenSocial }: {
  account: ManagedAccount; profile?: PublicProfile | null; busy: boolean;
  onManage: () => void; onOpenSocial: (url: string) => void;
}) {
  const socials = availableSocials(profile);
  return (
    <View style={styles.card}>
      <View style={styles.identity}>
        <AccountAvatar name={account.display_name} large />
        <View style={styles.identityText}>
          <Text style={styles.name}>{account.display_name}</Text>
          {account.email ? <Copy>{account.email}</Copy> : null}
        </View>
      </View>
      <View style={styles.accountDetails}>
        <Text style={[styles.status, !account.active && styles.inactive]}>{account.pending_approval ? 'Pending approval' : account.active ? 'Active' : 'Deactivated'}</Text>
        <Copy>{account.listings} {account.listings === 1 ? 'listing' : 'listings'}</Copy>
      </View>
      <View style={styles.accountActions}>
        <SocialLinks items={socials} onOpen={onOpenSocial} />
        <View style={styles.manage}>
          <Button label={account.pending_approval ? 'Approve account' : account.active ? 'Deactivate' : 'Reactivate account'}
            tone={account.active ? 'secondary' : 'primary'} disabled={busy || (account.pending_approval && !account.has_verified_listing)} onPress={onManage} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, padding: space.md, borderRadius: radius.panel,
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  identityText: { flex: 1, gap: 3 },
  name: { color: colors.ink, fontSize: 21, lineHeight: 25, fontWeight: '800', letterSpacing: -0.4 },
  accountDetails: { flexDirection: 'row', alignItems: 'center', gap: space.xs, flexWrap: 'wrap' },
  status: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, overflow: 'hidden',
    color: colors.accent, backgroundColor: colors.soft, fontSize: 12, fontWeight: '700' },
  inactive: { color: colors.danger, backgroundColor: '#faece8' },
  accountActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs,
    paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.line },
  manage: { marginLeft: 'auto', flexShrink: 1 },
  listing: { gap: space.xs, padding: space.sm, borderRadius: radius.panel, backgroundColor: colors.soft },
});

