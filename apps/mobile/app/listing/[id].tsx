import { Button, Copy, Message } from '@dorm/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getListing, recordListingEvent } from '../../src/features/listings/data';
import { BackButton } from '../../src/features/back-button';
import { FormDialog } from '../../src/features/form-dialog';
import { ListingSummary, ListingSummarySkeleton } from '../../src/features/listings/summary';
import { setBlockedOwners, usePrivacyPreferences } from '../../src/features/privacy-preferences';
import { Page } from '../../src/layout';
import { errorMessage, supabase } from '../../src/supabase';
import { useResource } from '../../src/use-resource';

export default function PublicListing() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const record = useRef<string | undefined>(undefined);
  const { blockedOwners, ready, usageEnabled } = usePrivacyPreferences();
  const [blocking, setBlocking] = useState(false);
  const [savingBlock, setSavingBlock] = useState(false);
  const [blockError, setBlockError] = useState('');
  const load = useCallback(() => getListing(id, 'public'), [id]);
  const listing = useResource(load, { enabled: ready, keepData: true });
  const owner = listing.data?.owner_id;
  const blocked = Boolean(owner && blockedOwners.includes(owner));

  const found = listing.data?.id;
  useEffect(() => {
    if (found && !blocked && usageEnabled && record.current !== found) {
      record.current = found;
      void recordListingEvent(found, 'view');
    }
  }, [found, blocked, usageEnabled]);

  async function blockLandlord() {
    if (!owner || savingBlock) return;
    setSavingBlock(true);
    setBlockError('');
    try {
      await setBlockedOwners([...blockedOwners, owner]);
      setBlocking(false);
    } catch (cause) {
      setBlockError(errorMessage(cause));
    } finally {
      setSavingBlock(false);
    }
  }

  return (
    <Page narrow refresh={listing.refresh}>
      <BackButton label="Back to previous page" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} />
      {(!ready || listing.loading) && <ListingSummarySkeleton label="Loading boarding house" />}
      {listing.error && <Message kind="error" title="Couldn’t load this listing" detail={listing.error}
        action={<Button label="Try again" tone="secondary" onPress={listing.reload} />} />}
      {listing.data === null && <Message title="Listing unavailable" detail="It may be awaiting review." />}
      {blocked && <Message title="You blocked this landlord" detail="Their listings are hidden on this device."
        action={<Button label="Privacy settings" onPress={() => router.push('/privacy')} />} />}
      {listing.data && !blocked && <>
        <ListingSummary listing={listing.data} publicView />
        {supabase && <Button label="Report listing" tone="secondary" onPress={() => router.push({ pathname: '/report-listing', params: { id } })} />}
        {owner && <Button label="Block this landlord" tone="plain" onPress={() => { setBlockError(''); setBlocking(true); }} />}
      </>}
      {blocking && <FormDialog title="Block this landlord?" onClose={() => { if (!savingBlock) setBlocking(false); }}>
        <Copy>Their listings will be hidden on this device. You can undo this in Privacy.</Copy>
        {blockError && <Message kind="error" title="Couldn’t block landlord" detail={blockError} />}
        <Button label="Block landlord" busy={savingBlock} onPress={() => void blockLandlord()} />
        <Button label="Cancel" tone="plain" disabled={savingBlock} onPress={() => setBlocking(false)} />
      </FormDialog>}
    </Page>
  );
}
