import { Button, Copy, Heading, Message } from '@dorm/ui';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import { useAuth } from '../../src/features/auth';
import { ListingRow, ListingRowsSkeleton } from '../../src/features/listings/browse-ui';
import { Metrics, ViewsChart } from '../../src/features/analytics-ui';
import { getLandlordInsights, getListingCover } from '../../src/features/listings/data';
import { RoleGate } from '../../src/features/role-gate';
import { Page } from '../../src/layout';
import { useResource } from '../../src/use-resource';

export default function Insights() {
  return <RoleGate role="landlord"><LandlordInsights /></RoleGate>;
}

function LandlordInsights() {
  const router = useRouter();
  const owner = useAuth().session!.user.id;
  const load = useCallback(async () => {
    const insights = await getLandlordInsights();
    const top = insights.top_listings[0];
    return { insights, listing: top ? await getListingCover(top.id, owner) : null };
  }, [owner]);
  const resource = useResource(load, { keepData: true });
  const data = resource.data?.insights;
  const topListing = resource.data?.listing;
  return (
    <Page narrow refresh={resource.refresh}>
      {resource.error && <Message kind="error" title="Couldn’t load insights" detail={resource.error}
        action={<Button label="Try again" tone="secondary" onPress={resource.reload} />} />}
      <Metrics loading={resource.loading} items={[
        { label: 'Views in the last 30 days', value: data && (data.events.view ?? 0) },
        { label: 'Contact actions', value: data && ((data.events.contact ?? 0) + (data.events.facebook ?? 0)) },
      ]} />
      <ViewsChart title="Views this week" days={data?.weekly} loading={resource.loading} showPeriod={false} />
      <View style={{ gap: 9 }}>
        <Heading size="card">Most viewed</Heading>
        {resource.loading && <ListingRowsSkeleton label="Loading listing rankings" count={1} />}
        {data?.top_listings.length === 0 && <Copy>Your most-viewed listings will appear here.</Copy>}
        {topListing && <ListingRow listing={topListing}
          onPress={() => router.push({ pathname: '/landlord/[id]', params: { id: topListing.id } })} />}
      </View>
    </Page>
  );
}

