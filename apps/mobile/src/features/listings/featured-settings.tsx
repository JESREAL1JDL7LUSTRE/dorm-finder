import { Button, Copy, Field, Heading, colors, space } from '@dorm/ui';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FormDialog } from '../form-dialog';
import { defaultFeatureDays, featureDeadline, isFeatured, maxFeatureDays, remainingFeatureDays, type FeaturedPeriod } from './featured';
import { useFeaturedClock } from './use-featured-clock';

export function FeaturedSettings({ listing, canFeature, busy, onSave }: {
  listing: FeaturedPeriod; canFeature: boolean; busy: boolean; onSave: (days: number | null) => void;
}) {
  const now = useFeaturedClock([listing]);
  const featured = isFeatured(listing, now);
  const [initialDays, setInitialDays] = useState<number | null>(null);

  function openDuration() {
    const current = Date.now();
    setInitialDays(isFeatured(listing, current) ? remainingFeatureDays(listing, current) : defaultFeatureDays);
  }
  const closeDuration = () => setInitialDays(null);

  if (!featured && !canFeature) return null;

  return (
    <View style={styles.section}>
      {featured ? (
        <>
          <View style={styles.heading}>
            <Heading size="card">Featured on Home</Heading>
            <Copy>Ends {new Date(featureDeadline(listing)).toLocaleString(undefined, {
              dateStyle: 'medium', timeStyle: 'short',
            })}</Copy>
          </View>
          <View style={styles.actions}>
            {canFeature && <Button stretch label="Change duration" tone="secondary" disabled={busy} onPress={openDuration} />}
            <Button stretch label="Unfeature" tone="plain" disabled={busy} onPress={() => onSave(null)} />
          </View>
        </>
      ) : <Button label="Feature on Home" tone="secondary" disabled={busy} onPress={openDuration} />}
      {initialDays !== null && canFeature && (
        <FormDialog title={featured ? 'Change duration' : 'Feature on Home'} onClose={closeDuration}>
          <FeatureDurationForm initialDays={initialDays} saveLabel={featured ? 'Save duration' : 'Feature listing'}
            onClose={closeDuration} onSave={(days) => { closeDuration(); onSave(days); }} />
        </FormDialog>
      )}
    </View>
  );
}

function FeatureDurationForm({ initialDays, saveLabel, onClose, onSave }: {
  initialDays: number; saveLabel: string; onClose: () => void; onSave: (days: number) => void;
}) {
  const [duration, setDuration] = useState(String(initialDays));
  const [error, setError] = useState('');

  function save() {
    const value = duration.trim();
    const days = Number(value);
    if (!/^\d+$/.test(value) || days < 1 || days > maxFeatureDays) {
      setError(`Enter a whole number from 1 to ${maxFeatureDays}.`);
      return;
    }
    onSave(days);
  }

  return (
    <>
      <Field label="Duration in days" value={duration} keyboardType="number-pad" error={error || undefined} selectTextOnFocus
        onChangeText={(value) => { setDuration(value); setError(''); }} onSubmitEditing={save} />
      <Copy>The duration starts when you save.</Copy>
      <View style={styles.actions}>
        <Button stretch label="Cancel" tone="secondary" onPress={onClose} />
        <Button stretch label={saveLabel} onPress={save} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  section: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.sm, gap: space.xs },
  heading: { gap: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
