import { Button, Copy, Heading, Message, Skeleton, SkeletonBlock, SkeletonLine, colors, radius, space } from '@dorm/ui';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { usageRanges, type UsageMetric, type UsageRange, type UsageReport } from './usage-data';
import { UsageLine } from './usage-line';

const metrics: Record<UsageMetric, { label: string; description: string }> = {
  app_opens: { label: 'App opens', description: 'Counts launches and returns to the foreground from people sharing usage statistics.' },
  active_devices: { label: 'Active devices', description: 'Counts opted-in app installs and browser profiles active in this range.' },
  listing_views: { label: 'Listing views', description: 'Counts opens of published listing details from people sharing usage statistics.' },
};
const metricKeys: UsageMetric[] = ['app_opens', 'active_devices', 'listing_views'];

export function UsageChart({ range, onRange, report, loading, error, onRetry }: {
  range: UsageRange; onRange: (range: UsageRange) => void; report?: UsageReport; loading: boolean;
  error?: string; onRetry: () => void;
}) {
  const [metric, setMetric] = useState<UsageMetric>('listing_views');
  const current = metrics[metric];

  return (
    <View style={styles.panel}>
      <Heading size="card">App activity</Heading>
      <View style={styles.metrics}>
        {metricKeys.map((key) => {
          const label = metrics[key].label;
          const selected = key === metric;
          const total = report?.totals[key];
          return (
            <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected }}
              accessibilityLabel={label + (total === undefined ? '' : ', ' + total.toLocaleString())}
              onPress={() => setMetric(key)} style={[styles.metric, selected && styles.selectedMetric]}>
              {loading ? <Skeleton label={'Loading ' + label}><SkeletonLine width={34} lineHeight={24} /></Skeleton> :
                <Text style={styles.total} numberOfLines={1} adjustsFontSizeToFit>{total?.toLocaleString() ?? '—'}</Text>}
              <Text style={styles.metricLabel}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.ranges}>
        {usageRanges.map((value) => (
          <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: range === value }}
            accessibilityLabel={value === 'all' ? 'All retained activity' : value === '24h' ? 'Last 24 hours' : 'Last ' + value.slice(0, -1) + ' days'}
            onPress={() => onRange(value)} style={styles.range}>
            <Text style={[styles.rangeText, range === value && styles.selectedRange]}>{value === 'all' ? 'Retained' : value.toUpperCase()}</Text>
          </Pressable>
        ))}
      </View>
      {loading && <Skeleton label={'Loading ' + current.label.toLowerCase()}>
        <SkeletonBlock height={184} cornerRadius={radius.control} />
      </Skeleton>}
      {report && report.points.length > 0 && (
        <UsageLine key={range + metric} points={report.points} metric={metric}
          bucket={report.bucket ?? (range === '24h' ? 'hour' : 'day')} label={current.label} />
      )}
      {error && <Message kind="error" title="Couldn’t load activity" detail={error}
        action={<Button label="Try again" tone="secondary" onPress={onRetry} />} />}
      <Copy>{current.description}</Copy>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 14, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.surface, gap: space.sm },
  metrics: { flexDirection: 'row', gap: space.xs },
  metric: { flex: 1, minWidth: 0, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line,
    borderRadius: radius.control, paddingVertical: space.xs, paddingHorizontal: 8, gap: 3, justifyContent: 'center' },
  selectedMetric: { backgroundColor: colors.soft, borderColor: colors.accent },
  total: { color: colors.ink, fontSize: 22, lineHeight: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  metricLabel: { color: colors.muted, fontSize: 11, lineHeight: 15, fontWeight: '600' },
  ranges: { flexDirection: 'row', gap: space.xs, borderBottomWidth: 1, borderBottomColor: colors.line },
  range: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  rangeText: { color: colors.muted, fontSize: 13, fontWeight: '700', paddingVertical: 4, paddingHorizontal: 10,
    borderRadius: radius.pill, overflow: 'hidden' },
  selectedRange: { color: colors.accent, backgroundColor: colors.soft },
});
