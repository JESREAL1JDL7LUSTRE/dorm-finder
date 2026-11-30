import { Button, Copy, Field, Heading, Message, space } from '@dorm/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { getListing, getListingEdit, reviewListing } from '../../src/features/listings/data';
import { priceLabel } from '../../src/features/listings/listing';
import { BackButton } from '../../src/features/back-button';
import { ListingSummary, ListingSummarySkeleton } from '../../src/features/listings/summary';
import { RoleGate } from '../../src/features/role-gate';
import { Page } from '../../src/layout';
import { errorMessage } from '../../src/supabase';
import { useResource } from '../../src/use-resource';

export default function AdminReview() {
  return <RoleGate role="admin"><Review /></RoleGate>;
}

function Review() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useCallback(async () => {
    const item = await getListing(id, 'admin');
    if (!item) return null;
    const { proposal } = await getListingEdit(id);
    return item.status === 'pending' || proposal ? { item, proposal } : null;
  }, [id]);
  const listing = useResource(load);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'approve' | 'reject'>();
  const busyRef = useRef(false);
  const mounted = useRef(false);
  const [error, setError] = useState('');
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function decide(approve: boolean) {
    if (busyRef.current || !listing.data) return;
    setError('');
    if (!approve && !note.trim()) {
      setError('Enter a note so the landlord knows what to change.');
      return;
    }
    busyRef.current = true;
    setBusy(approve ? 'approve' : 'reject');
    try {
      await reviewListing(id, approve, note, (listing.data.proposal ?? listing.data.item).updated_at);
      if (mounted.current) router.dismissTo('/admin/review');
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      busyRef.current = false;
      setBusy(undefined);
    }
  }
  return (
    <Page narrow>
      <BackButton label="Back to review queue" onPress={() => router.dismissTo('/admin/review')} />
      {listing.loading && <ListingSummarySkeleton label="Loading submission" />}
      {listing.error && <Message kind="error" title="Couldn’t load submission" detail={listing.error}
        action={<Button label="Try again" tone="secondary" onPress={listing.reload} />} />}
      {listing.data === null && <Message title="Submission is no longer in review" />}
      {listing.data && <ListingSummary listing={listing.data.proposal
        ? { ...listing.data.proposal, profile: listing.data.item.profile } : listing.data.item} />}
      {listing.data?.proposal && (
        <View style={{ gap: space.xs }}>
          <Heading size="card">Proposed edits</Heading>
          {[
            ['Title', listing.data.item.title, listing.data.proposal.title],
            ['Area', listing.data.item.address, listing.data.proposal.address],
            ['Rent', priceLabel(listing.data.item.monthly_rent), priceLabel(listing.data.proposal.monthly_rent)],
            ['Description', listing.data.item.description, listing.data.proposal.description],
            ['Location', listing.data.item.latitude + ', ' + listing.data.item.longitude, listing.data.proposal.latitude + ', ' + listing.data.proposal.longitude],
            ['Contact name', listing.data.item.contact_name, listing.data.proposal.contact_name],
            ['Phone', listing.data.item.phone, listing.data.proposal.phone],
            ['Email', listing.data.item.email, listing.data.proposal.email],
            ['Facebook', listing.data.item.facebook_url, listing.data.proposal.facebook_url],
          ].filter(([, before, after]) => before !== after).map(([label, before, after]) => (
            <View key={label} style={{ gap: 2 }}>
              <Heading size="card">{label}</Heading>
              <Copy>{'Current: ' + (before || '—')}</Copy><Copy>{'Proposed: ' + (after || '—')}</Copy>
            </View>
          ))}
          {listing.data.item.photo_paths.join() !== listing.data.proposal.photo_paths.join() && <Copy>Photos were updated.</Copy>}
        </View>
      )}
      <View style={{ gap: space.sm }}>
        <Heading accessibilityLevel={2}>Review decision</Heading>
        {(listing.loading || listing.data) && (
          <>
            <Field label="Feedback for the landlord (required when requesting changes)" multiline maxLength={500}
              editable={!busy && !listing.loading} value={note} onChangeText={setNote} />
            {error ? <Message kind="error" title="Couldn’t record your decision" detail={error} /> : null}
            <View style={styles.actions}>
              <View style={styles.action}>
                <Button stretch label="Request changes" tone="secondary" busy={busy === 'reject'}
                  disabled={busy === 'approve' || listing.loading} onPress={() => void decide(false)} />
              </View>
              <View style={styles.action}>
                <Button stretch label={listing.data?.proposal ? 'Approve edits' : 'Approve and publish'}
                  busy={busy === 'approve'} disabled={busy === 'reject' || listing.loading} onPress={() => void decide(true)} />
              </View>
            </View>
          </>
        )}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: space.xs },
  action: { flex: 1, minWidth: 0 },
});
