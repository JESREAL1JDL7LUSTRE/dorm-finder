import { Button, Copy, Heading, Message, Status, space } from '@dorm/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '../../src/features/auth';
import { BackButton } from '../../src/features/back-button';
import { getListing, getListingEdit, setListingTaken } from '../../src/features/listings/data';
import { ListingForm } from '../../src/features/listings/form';
import type { Listing } from '../../src/features/listings/listing';
import { ListingManagement } from '../../src/features/listings/listing-management';
import { ListingSummary, ListingSummarySkeleton } from '../../src/features/listings/summary';
import { RoleGate } from '../../src/features/role-gate';
import { Page } from '../../src/layout';
import { errorMessage } from '../../src/supabase';
import { useResource } from '../../src/use-resource';

export default function ListingEditor() {
  return <RoleGate role="landlord" allowPending><Editor /></RoleGate>;
}

function Editor() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, pending } = useAuth();
  const owner = session!.user.id;
  const isNew = id === 'new';
  const load = useCallback(async () => {
    if (isNew) return null;
    const item = await getListing(id, 'mine', owner);
    if (!item) return null;
    const edit = item.status === 'approved' && !pending ? await getListingEdit(id) : null;
    return { item, edit };
  }, [isNew, id, owner, pending]);
  const listing = useResource(load, { enabled: !isNew, keepData: true });
  const item = listing.data?.item;
  const edit = listing.data?.edit;
  const [editing, setEditing] = useState(false);
  const [savingAvailability, setSavingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');
  const availabilityRequest = useRef(false);
  const [localStatus, setLocalStatus] = useState<{ id: string; status: Listing['status'] }>();
  const status = localStatus?.id === id ? localStatus.status : item?.status;
  const canEdit = item && item.status !== 'pending' && !(pending && item.status === 'approved') && !edit?.proposal;

  async function toggleAvailability() {
    const previous = listing.data;
    if (!previous || availabilityRequest.current) return;
    const taken = !previous.item.is_taken;
    availabilityRequest.current = true;
    setSavingAvailability(true);
    setAvailabilityError('');
    listing.update({ ...previous, item: { ...previous.item, is_taken: taken } });
    try {
      await setListingTaken(id, taken);
      listing.reload();
    } catch (error) {
      listing.update(previous);
      setAvailabilityError(errorMessage(error));
    } finally {
      availabilityRequest.current = false;
      setSavingAvailability(false);
    }
  }

  return (
    <Page narrow>
      <BackButton label={editing ? 'Back to listing details' : 'Back to my listings'}
        onPress={() => editing ? setEditing(false) : router.dismissTo('/landlord')} />
      {!isNew && listing.loading && <ListingSummarySkeleton label="Loading your listing" managed />}
      {listing.error && <Message kind="error" title="Couldn’t load listing" detail={listing.error}
        action={<Button label="Try again" tone="secondary" onPress={listing.reload} />} />}
      {!isNew && listing.data === null && <Message title="Listing unavailable" />}
      {isNew && <><Heading size="hero" accessibilityLevel={1}>Add a boarding house</Heading><ListingForm owner={owner} /></>}
      {item && !editing && (
        <ListingSummary listing={item} management={<>
          <ListingManagement listing={{ ...item, pendingEdit: Boolean(edit?.proposal) }} showAvailability>
            {((!pending && item.status === 'approved') || canEdit) && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
                {!pending && item.status === 'approved' && <Button stretch label={item.is_taken ? 'Mark as available' : 'Mark as taken'}
                  tone="secondary" busy={savingAvailability} onPress={() => void toggleAvailability()} />}
                {canEdit && <Button stretch label="Edit listing" onPress={() => setEditing(true)} />}
              </View>
            )}
          </ListingManagement>
          {availabilityError ? <Message kind="error" title="Couldn’t change availability" detail={availabilityError} /> : null}
          {edit?.proposal && <Message title="Edit awaiting admin review"
            detail={'Proposed: ' + edit.proposal.title + ' · ' + edit.proposal.address} />}
          {!edit?.proposal && (edit?.feedback || item.review_note) &&
            <Message title="Reviewer feedback" detail={edit?.feedback || item.review_note} />}
        </>} />
      )}
      {canEdit && editing && (
        <>
          <Heading size="hero" accessibilityLevel={1}>Edit boarding house</Heading>
          <Status status={status ?? item.status} />
          {item.status === 'approved' && <Copy>The current listing stays visible while your edits are reviewed.</Copy>}
          <ListingForm key={item.id} owner={owner} listing={item}
            onStatusChange={(status) => setLocalStatus({ id, status })} />
        </>
      )}
    </Page>
  );
}
