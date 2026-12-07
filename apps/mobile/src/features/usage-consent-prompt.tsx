import { Button, Copy, Message } from '@dorm/ui';
import { usePathname, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { FormDialog } from './form-dialog';
import { setUsageEnabled, usePrivacyPreferences } from './privacy-preferences';

export function UsageConsentPrompt() {
  const path = usePathname();
  const router = useRouter();
  const { ready, hasUsageChoice } = usePrivacyPreferences();
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!ready || hasUsageChoice || path === '/privacy' || path === '/delete-account' || path === '/listing-rules') return null;

  async function choose(enabled: boolean) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      await setUsageEnabled(enabled);
    } catch {
      setError('Couldn’t save your choice. You can still continue without sharing.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <FormDialog title="Share optional usage statistics?" closeLabel="Skip usage statistics" onClose={() => void choose(false)}>
      <Copy>If you’re 18 or older, you can share app opens, listing activity, and a random device identifier to help us understand how DormDito is used.</Copy>
      <Copy>You can use DormDito either way and change your choice in Privacy.</Copy>
      {error ? <Message kind="error" title={error} /> : null}
      <Button label="I’m 18 or older and agree" busy={busy} disabled={busy} onPress={() => void choose(true)} />
      <Button label="Continue without sharing" tone="secondary" disabled={busy} onPress={() => void choose(false)} />
      <Button label="Read privacy notice" tone="plain" disabled={busy} onPress={() => router.push('/privacy')} />
    </FormDialog>
  );
}
