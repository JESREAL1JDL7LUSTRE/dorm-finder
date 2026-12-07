import { Button, Copy, Heading, Message, Skeleton, SkeletonLine, colors, radius, space } from '@dorm/ui';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { BackButton } from '../../src/features/back-button';
import { getListingReports, reportReasons, resolveListingReport } from '../../src/features/privacy-data';
import { RoleGate } from '../../src/features/role-gate';
import { Page } from '../../src/layout';
import { errorMessage } from '../../src/supabase';
import { useResource } from '../../src/use-resource';

export default function Reports() {
  return <RoleGate role="admin"><ReportQueue /></RoleGate>;
}

function ReportQueue() {
  const router = useRouter();
  const reports = useResource(getListingReports, { keepData: true });
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState('');

  async function resolve(id: string) {
    if (busy || !reports.data) return;
    const previous = reports.data;
    setBusy(id);
    setError('');
    reports.update(previous.filter((item) => item.id !== id));
    try {
      await resolveListingReport(id);
      reports.reload();
    } catch (cause) {
      reports.update(previous);
      setError(errorMessage(cause));
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <Page narrow refresh={reports.refresh}>
      <BackButton label="Back to admin dashboard" onPress={() => router.dismissTo('/admin')} />
      <Heading accessibilityLevel={1} size="hero">Listing reports</Heading>
      {reports.loading && <Skeleton label="Loading listing reports"><SkeletonLine width="85%" /><SkeletonLine width="65%" /></Skeleton>}
      {reports.error && <Message kind="error" title="Couldn’t load reports" detail={reports.error}
        action={<Button label="Try again" onPress={reports.reload} />} />}
      {error && <Message kind="error" title="Couldn’t resolve report" detail={error} />}
      {reports.data?.length === 0 && <Message title="No open listing reports" />}
      {reports.data?.map((report) => (
        <View key={report.id} style={{ gap: space.xs, padding: space.md, borderRadius: radius.panel, backgroundColor: colors.surface }}>
          <Heading accessibilityLevel={2} size="card">{report.title}</Heading>
          <Copy>{reportReasons.find(([reason]) => reason === report.reason)?.[1]}</Copy>
          <Copy>{new Date(report.reported_at).toLocaleDateString()}</Copy>
          {!!report.detail && <Copy>{report.detail}</Copy>}
          <Button label="Review listing" tone="secondary" onPress={() => router.push({ pathname: '/admin/users/listing/[id]', params: { id: report.listing_id, source: 'reports' } })} />
          <Button label="Resolve report" tone="plain" disabled={Boolean(busy)} onPress={() => void resolve(report.id)} />
        </View>
      ))}
    </Page>
  );
}
