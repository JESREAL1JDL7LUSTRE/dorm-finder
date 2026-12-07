import { Button, Message, colors } from '@dorm/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { BackButton } from '../../../../src/features/back-button';
import { getListing, setListingFeatured, setListingHidden } from '../../../../src/features/listings/data';
import { featureEnd, isFeatured } from '../../../../src/features/listings/featured';
import { FeaturedSettings } from '../../../../src/features/listings/featured-settings';
import type { Listing } from '../../../../src/features/listings/listing';
import { ListingManagement } from '../../../../src/features/listings/listing-management';
import { ListingSummary, ListingSummarySkeleton } from '../../../../src/features/listings/summary';
import { ConfirmationDialog, listingVisibilityConfirmation, type Confirmation } from '../../../../src/features/management-ui';
import { RoleGate } from '../../../../src/features/role-gate';
import { Page } from '../../../../src/layout';
import { errorMessage } from '../../../../src/supabase';
import { useResource } from '../../../../src/use-resource';

export default function ManagedListing() {
  return <RoleGate role="admin"><Detail /></RoleGate>;
}

function Detail() {
  const router = useRouter();
  const { id, source } = useLocalSearchParams<{ id: string; source?: string }>();
  const load = useCallback(() => getListing(id, 'admin'), [id]);
  const listing = useResource(load, { keepData: true });
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const saving = useRef(false);
  async function saveChange(change: Partial<Listing>, write: () => Promise<void>) {
    const previous = listing.data;
    if (!previous || saving.current) return;
    saving.current = true;
    setBusy(true);
    setConfirmation(null);
    setFailure('');
    listing.update({ ...previous, ...change });
    try {
      await write();
      listing.reload();
    } catch (error) {
      listing.update(previous);
      setFailure(errorMessage(error));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function saveFeatured(days: number | null) {
    if (!listing.data) return;
    const now = Date.now();
    const started = isFeatured(listing.data, now) ? listing.data.featured_at : new Date(now).toISOString();
    void saveChange({ featured_at: days === null ? null : started,
      featured_until: days === null ? null : featureEnd(now, days) }, () => setListingFeatured(id, days));
  }

  function confirmVisibility() {
    if (!listing.data) return;
    setConfirmation(listingVisibilityConfirmation(listing.data, (hidden) => {
      void saveChange({ hidden_at: hidden ? new Date().toISOString() : null }, () => setListingHidden(id, hidden));
    }));
  }

  return (
    <Page narrow refresh={busy ? undefined : listing.refresh}>
      <BackButton label={source === 'reports' ? 'Back to listing reports' : 'Back to landlord account'}
        onPress={() => router.canGoBack() ? router.back() : router.replace(source === 'reports' ? '/admin/reports' : '/admin/users')} />
      {listing.loading && <ListingSummarySkeleton label="Loading listing" managed />}
      {listing.error && <Message kind="error" title="Couldn’t load listing" detail={listing.error}
        action={<Button label="Try again" tone="secondary" onPress={listing.reload} />} />}
      {listing.data === null && <Message title="Listing unavailable" />}
      {listing.data && (
        <ListingSummary listing={listing.data} management={<>
          <ListingManagement listing={listing.data}>
            <FeaturedSettings key={id} listing={listing.data} busy={busy}
              canFeature={listing.data.status === 'approved' && !listing.data.hidden_at} onSave={saveFeatured} />
            <View style={{ borderTopWidth: 1, borderTopColor: colors.line }}>
              <Button label={listing.data.hidden_at ? 'Reactivate listing' : 'Deactivate listing'} tone="plain"
                disabled={busy} onPress={confirmVisibility} />
            </View>
          </ListingManagement>
          {failure ? <Message kind="error" title="Couldn’t save the change" detail={failure} /> : null}
        </>} />
      )}
      <ConfirmationDialog value={confirmation} onCancel={() => setConfirmation(null)} />
    </Page>
  );
}

