import { Button, Message } from '@dorm/ui';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Metrics, StatusChart, TopAreas } from '../../src/features/analytics-ui';
import { getOverview } from '../../src/features/listings/data';
import { RoleGate } from '../../src/features/role-gate';
import { UsageChart } from '../../src/features/usage-chart';
import { getUsageReport, type UsageRange } from '../../src/features/usage-data';
import { Page } from '../../src/layout';
import { useResource } from '../../src/use-resource';

export default function Admin() {
  return <RoleGate role="admin"><Dashboard /></RoleGate>;
}

function Dashboard() {
  const router = useRouter();
  const overview = useResource(getOverview, { keepData: true });
  const [range, setRange] = useState<UsageRange>('30d');
  const loadUsage = useCallback(() => getUsageReport(range), [range]);
  const usage = useResource(loadUsage, { keepData: true });
  const data = overview.data;
  const status = data?.statuses;
  return (
    <Page narrow refresh={{ refreshing: overview.refresh.refreshing || usage.refresh.refreshing,
      onRefresh: () => { overview.refresh.onRefresh(); usage.refresh.onRefresh(); } }}>
      <Button label="Listing reports" tone="secondary" onPress={() => router.push('/admin/reports')} />
      <UsageChart range={range} onRange={setRange} report={usage.data} loading={usage.loading} error={usage.error} onRetry={usage.reload} />
      {overview.error && <Message kind="error" title="Couldn’t load analytics" detail={overview.error}
        action={<Button label="Try again" tone="secondary" onPress={overview.reload} />} />}
      <Metrics compact loading={overview.loading} items={[
        { label: 'Accounts', value: data?.users.total }, { label: 'Landlords', value: data?.users.landlords },
        { label: 'Active accounts', value: data?.users.active },
      ]} />
      <Metrics compact loading={overview.loading} items={[
        { label: 'Awaiting review', value: data?.awaiting }, { label: 'Approved listings', value: status && (status.approved ?? 0) },
        { label: 'Deactivated listings', value: status && (status.hidden ?? 0) },
      ]} />
      <StatusChart values={status && [status.approved ?? 0, status.pending ?? 0, (status.draft ?? 0) + (status.rejected ?? 0),
        status.hidden ?? 0]} loading={overview.loading} />
      <TopAreas areas={data?.top_areas} loading={overview.loading} />
    </Page>
  );
}

