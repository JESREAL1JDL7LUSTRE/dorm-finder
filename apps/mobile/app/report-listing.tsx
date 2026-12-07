import { Button, Copy, Field, Heading, Message } from '@dorm/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { BackButton } from '../src/features/back-button';
import { reportListing, reportReasons } from '../src/features/privacy-data';
import { SelectField } from '../src/features/select-field';
import { Page } from '../src/layout';
import { errorMessage } from '../src/supabase';

const choices = [['', 'Choose a reason'], ...reportReasons] as const;

export default function ReportListing() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [reason, setReason] = useState<typeof choices[number][0]>('');
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const sending = useRef(false);
  const back = () => {
    if (busy) return;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  const ready = Boolean(id && reason && (reason !== 'other' || detail.trim()));

  async function send() {
    if (!id || !reason || !ready || sending.current) return;
    sending.current = true;
    setBusy(true);
    setError('');
    try {
      await reportListing(id, reason, detail.trim());
      setSent(true);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <Page narrow>
      <BackButton label="Back to listing" onPress={back} />
      <Heading size="hero" accessibilityLevel={1}>Report listing</Heading>
      {sent ? <Message title="Report sent" detail="DormDito’s moderation team will review this listing."
        action={<Button label="Return to listing" onPress={back} />} /> : (
        <>
          <Copy>Tell our moderation team what happened. Leave out passwords, identity documents, and unrelated personal details.</Copy>
          <SelectField label="Reason" value={reason} options={choices} onChange={setReason} />
          <Field label={reason === 'other' ? 'What happened?' : 'Details (optional)'} value={detail} onChangeText={setDetail}
            multiline maxLength={500} editable={!busy} />
          {error && <Message kind="error" title="Couldn’t send report" detail={error} />}
          <Button label="Send report" busy={busy} disabled={!ready} onPress={() => void send()} />
        </>
      )}
    </Page>
  );
}
