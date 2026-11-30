import { Button, Copy, Field, Heading, Message, Status, colors, radius, space } from '@dorm/ui';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { errorMessage } from '../../supabase';
import { removePhotos, saveListing, submitListing, submitListingRevision, uploadPhoto } from './data';
import { emptyDraft, parseCoordinates, parseDraft, toDraft, type Draft, type Listing } from './listing';
import LocationMap, { type Coordinates } from './location-map';
import { choosePhotos, maxPhotos, photoBytes, type SelectedPhoto } from './photos';

export function ListingForm({ owner, listing, onStatusChange }: {
  owner: string; listing?: Listing; onStatusChange?: (status: Listing['status']) => void;
}) {
  const router = useRouter();
  const [id] = useState(() => listing?.id ?? randomUUID());
  const [draft, setDraft] = useState(() => listing ? toDraft(listing) : emptyDraft);
  const [photos, setPhotos] = useState<SelectedPhoto[]>(() => listing?.photo_paths.map((path) => ({
    path, uri: listing.photoSources?.[path],
  })) ?? []);
  const savedPaths = useRef(listing?.photo_paths ?? []);
  const savedStatus = useRef(listing?.status ?? 'draft');
  const existing = useRef(Boolean(listing));
  const isRevision = listing?.status === 'approved';
  const busyRef = useRef(false);
  const mounted = useRef(false);
  const [busy, setBusy] = useState<'save' | 'submit' | 'photos'>();
  const [error, setError] = useState('');
  const point = parseCoordinates(draft.latitude, draft.longitude) ?? undefined;
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function update(key: keyof Draft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function pickPoint({ latitude, longitude }: Coordinates) {
    if (!busyRef.current) setDraft((current) => ({
      ...current, latitude: latitude.toFixed(6), longitude: longitude.toFixed(6),
    }));
  }

  async function pick() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy('photos');
    setError('');
    try {
      const selected = await choosePhotos(owner, id, maxPhotos - photos.length);
      setPhotos((current) => [...current, ...selected]);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      busyRef.current = false;
      setBusy(undefined);
    }
  }

  async function save(submit: boolean) {
    if (busyRef.current) return;
    busyRef.current = true;
    setError('');
    const uploads: string[] = [];
    try {
      const data = parseDraft(draft);
      if (submit && !photos.length) throw new Error('Add at least one photo before submitting.');
      setBusy(submit ? 'submit' : 'save');
      if (submit) onStatusChange?.('pending');
      for (const photo of photos) {
        if (!photo.asset) continue;
        const { bytes, mime } = await photoBytes(photo.asset);
        await uploadPhoto(photo.path, bytes, mime);
        uploads.push(photo.path);
      }
      const paths = photos.map((photo) => photo.path);
      if (isRevision) {
        await submitListingRevision(id, data, paths);
        savedPaths.current = paths;
        if (mounted.current) router.dismissTo('/landlord');
        return;
      }
      await saveListing(id, data, paths, existing.current);
      const removed = savedPaths.current.filter((path) => !paths.includes(path));
      existing.current = true;
      savedPaths.current = paths;
      savedStatus.current = 'draft';
      setPhotos((current) => current.map(({ path, uri }) => ({ path, uri })));
      void removePhotos(removed).catch(() => {});
      if (submit) await submitListing(id);
      if (mounted.current) router.dismissTo('/landlord');
    } catch (error) {
      if (mounted.current) onStatusChange?.(savedStatus.current);
      await removePhotos(uploads.filter((path) => !savedPaths.current.includes(path))).catch(() => {});
      setError(errorMessage(error));
    } finally {
      busyRef.current = false;
      setBusy(undefined);
    }
  }

  return (
    <View style={styles.form}>
      <Field label="Listing name" value={draft.title} onChangeText={(value) => update('title', value)} maxLength={100} editable={!busy} />
      <Field label="Description" value={draft.description} onChangeText={(value) => update('description', value)}
        multiline maxLength={2000} editable={!busy} />
      <Field label="Monthly rent in pesos (optional)" value={draft.monthly_rent} onChangeText={(value) => update('monthly_rent', value)}
        keyboardType="number-pad" editable={!busy} />
      <Heading accessibilityLevel={2}>Location</Heading>
      <Field label="Street address and city" value={draft.address} onChangeText={(value) => update('address', value)}
        maxLength={200} editable={!busy} />
      <Copy>Tap the map to drop a pin, or enter the coordinates.</Copy>
      <LocationMap point={point} onPick={pickPoint} />
      <View style={styles.horizontal}>
        <View style={styles.column}><Field label="Latitude" value={draft.latitude} onChangeText={(value) => update('latitude', value)}
          keyboardType="numbers-and-punctuation" placeholder="14.654900" editable={!busy} /></View>
        <View style={styles.column}><Field label="Longitude" value={draft.longitude} onChangeText={(value) => update('longitude', value)}
          keyboardType="numbers-and-punctuation" placeholder="121.068400" editable={!busy} /></View>
      </View>
      <Heading accessibilityLevel={2}>Photos</Heading>
      <Copy>Add up to six photos. The first photo is shown on Explore.</Copy>
      {photos.length > 0 && (
        <View style={styles.horizontal}>
          {photos.map(({ path, uri }, index) => (
            <View key={path} style={styles.thumbnailGroup}>
              {uri ? <Image source={{ uri }} style={styles.thumbnail} accessibilityLabel={'Photo ' + (index + 1)} />
                : <View style={styles.thumbnail} />}
              <Button label={'Remove photo ' + (index + 1)} tone="plain" disabled={Boolean(busy)}
                onPress={() => setPhotos((current) => current.filter((photo) => photo.path !== path))} />
            </View>
          ))}
        </View>
      )}
      <Button label="Add photos" tone="secondary" busy={busy === 'photos'} disabled={Boolean(busy) || photos.length >= maxPhotos}
        onPress={() => void pick()} />
      <Heading accessibilityLevel={2}>Public contact details</Heading>
      <Copy>Visitors can see the contact details you add after approval.</Copy>
      <Field label="Contact name (optional)" value={draft.contact_name} onChangeText={(value) => update('contact_name', value)}
        maxLength={100} editable={!busy} />
      <Field label="Phone (optional)" value={draft.phone} onChangeText={(value) => update('phone', value)}
        keyboardType="phone-pad" maxLength={29} editable={!busy} />
      <Field label="Email (optional)" value={draft.email} onChangeText={(value) => update('email', value)}
        keyboardType="email-address" autoCapitalize="none" maxLength={254} editable={!busy} />
      <Field label="Facebook link (optional)" value={draft.facebook_url} onChangeText={(value) => update('facebook_url', value)}
        placeholder="https://www.facebook.com/yourpage" keyboardType="url" autoCapitalize="none" maxLength={500} editable={!busy} />
      {error ? <Message title="Couldn’t save listing" detail={error} kind="error" /> : null}
      {busy === 'submit' && (
        <View accessibilityLiveRegion="polite">
          {!onStatusChange && <Status status="pending" />}
          <Copy>Sending for review…</Copy>
        </View>
      )}
      <Button label={busy === 'submit' ? 'Submitting…' : isRevision ? 'Save and submit edits' : 'Submit for review'}
        disabled={Boolean(busy)} onPress={() => void save(true)} />
      {!isRevision && <Button label={busy === 'save' ? 'Saving draft…' : 'Save draft'} tone="secondary"
        disabled={Boolean(busy)} onPress={() => void save(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.md },
  horizontal: { gap: space.sm, flexWrap: 'wrap', flexDirection: 'row' },
  column: { flex: 1, minWidth: 125 },
  thumbnailGroup: { width: 142, backgroundColor: colors.surface, borderRadius: radius.control, overflow: 'hidden' },
  thumbnail: { width: '100%', height: 100, backgroundColor: colors.soft },
});
