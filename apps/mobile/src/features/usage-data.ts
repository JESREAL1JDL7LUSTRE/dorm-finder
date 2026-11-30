import { database, supabase } from '../supabase';

export const usageRanges = ['24h', '7d', '30d', '90d', 'all'] as const;
export type UsageRange = typeof usageRanges[number];
export type UsageBucket = 'hour' | 'day' | 'month' | 'year';
export type UsageMetric = 'app_opens' | 'active_devices' | 'listing_views';
type UsageCounts = Record<UsageMetric, number>;
export type UsagePoint = UsageCounts & { at: string };
export type UsageReport = { start: string; end: string; bucket: UsageBucket; totals: UsageCounts; points: UsagePoint[] };

export async function getUsageReport(range: UsageRange): Promise<UsageReport> {
  const { data, error } = await database().rpc('admin_usage', { p_range: range });
  if (error) throw error;
  return data as UsageReport;
}

export async function recordAppOpen(id: string, installationId: string) {
  await supabase?.rpc('record_app_open', { p_id: id, p_installation_id: installationId });
}
