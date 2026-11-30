import { Copy, Heading, Skeleton, SkeletonLine, colors, radius, space } from '@dorm/ui';
import { StyleSheet, Text, View } from 'react-native';
import type { Activity } from './listings/data';

export const statusSeries = [
  { label: 'Published', color: colors.accent },
  { label: 'In review', color: '#d69e2e' },
  { label: 'Draft', color: '#8fa69d' },
  { label: 'Deactivated', color: colors.danger },
] as const;

export function Metrics({ items, loading, compact = false }: {
  items: { label: string; value?: number }[]; loading?: boolean; compact?: boolean;
}) {
  return (
    <View style={styles.metrics}>
      {items.map(({ label, value }) => (
        <View key={label} style={[styles.metric, compact && styles.compact]}>
          {loading ? <Skeleton label={'Loading ' + label}><SkeletonLine width={40} lineHeight={compact ? 25 : 28} /></Skeleton> :
            <Text style={[styles.number, compact && styles.compactNumber]}>{value?.toLocaleString() ?? '—'}</Text>}
          <Text style={styles.metricLabel}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

export function ViewsChart({ title, days, loading, showPeriod = true }: {
  title: string; days?: Activity['weekly']; loading?: boolean; showPeriod?: boolean;
}) {
  const max = Math.max(1, ...(days ?? []).map(({ views }) => views));
  return (
    <View style={styles.panel}>
      <View style={styles.title}><Heading size="card">{title}</Heading>{showPeriod && <Copy>Last 7 days</Copy>}</View>
      {loading && (
        <Skeleton label="Loading weekly views">
          <View style={styles.grid}>
            {[25, 39, 32, 55, 44, 68, 61].map((height, index) => (
              <View key={index} style={styles.column}>
                <View style={styles.track}><View style={[styles.bar, { height }]} /></View>
                <SkeletonLine width={8} lineHeight={15} />
              </View>
            ))}
          </View>
        </Skeleton>
      )}
      {days && (
        <View style={styles.grid} accessible accessibilityLabel={days.map(({ label, views }) => label + ' ' + views + ' views').join(', ')}>
          {days.map(({ day, label, views }, index) => (
            <View key={day} style={styles.column}>
              <View style={styles.track}><View style={[styles.bar, { height: Math.max(3, (views / max) * 82) },
                index === days.length - 1 && styles.activeBar]} /></View>
              <Text style={styles.small}>{label.slice(0, 1)}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function StatusChart({ values, loading }: { values?: number[]; loading?: boolean }) {
  const counts = values ?? [];
  return (
    <View style={styles.panel}>
      <Heading size="card">Listings by status</Heading>
      {(values || loading) && (
        <>
          {loading ? <Skeleton label="Loading listing status totals"><View style={styles.stacked} /></Skeleton> :
            <View style={styles.stacked} aria-hidden>
              {statusSeries.map(({ label, color }, i) => counts[i] > 0 && <View key={label} style={{ flex: counts[i], backgroundColor: color }} />)}
            </View>}
          <View style={styles.grid}>
            {statusSeries.map(({ label, color }, i) => (
              <View key={label} style={styles.legend}>
                <View style={[styles.dot, { backgroundColor: color }]} />
                {loading ? <><Copy>{label}</Copy><SkeletonLine width={18} /></> : <Copy>{label + ' (' + counts[i] + ')'}</Copy>}
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

export function TopAreas({ areas, loading }: { areas?: Activity['top_areas']; loading?: boolean }) {
  const max = Math.max(1, ...(areas ?? []).map(({ views }) => views));
  return (
    <View style={styles.panel}>
      <View style={styles.title}><Heading size="card">Top areas by views</Heading><Copy>Last 30 days</Copy></View>
      {loading && (
        <Skeleton label="Loading area totals" gap={10}>
          {(['64%', '54%', '46%'] as const).map((width) => (
            <View key={width} style={{ gap: space.xs }}>
              <View style={styles.title}><SkeletonLine width={width} /><SkeletonLine width={27} lineHeight={15} /></View>
              <View style={styles.areaTrack} />
            </View>
          ))}
        </Skeleton>
      )}
      {areas?.length === 0 && <Copy>Area rankings appear after people view listings.</Copy>}
      {areas?.map(({ area, views }) => (
        <View key={area} style={{ gap: space.xs }}>
          <View style={styles.title}><Copy>{area}</Copy><Text style={styles.small}>{views}</Text></View>
          <View style={styles.areaTrack}><View style={{ width: (views / max * 100) + '%', height: 7, backgroundColor: colors.accent }} /></View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { flex: 1, flexBasis: '45%', minHeight: 82, justifyContent: 'space-between', gap: 5, padding: 12,
    backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: radius.panel },
  compact: { flexBasis: '30%', minWidth: 78, minHeight: 74 },
  number: { fontSize: 26, lineHeight: 28, letterSpacing: -0.8, fontWeight: '800', color: colors.accent, fontVariant: ['tabular-nums'] },
  compactNumber: { fontSize: 23, lineHeight: 25 },
  metricLabel: { fontSize: 11.5, lineHeight: 15, color: colors.muted },
  panel: { padding: 14, borderRadius: radius.panel, borderWidth: 1,
    borderColor: colors.line, backgroundColor: colors.surface, gap: 10 },
  title: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  column: { flex: 1, alignItems: 'center', gap: 5 },
  track: { height: 92, width: '100%', justifyContent: 'flex-end', borderBottomWidth: 1, borderColor: colors.line },
  bar: { width: '100%', borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: colors.soft },
  activeBar: { backgroundColor: colors.accent },
  small: { color: colors.muted, fontSize: 12, lineHeight: 15, fontVariant: ['tabular-nums'] },
  stacked: { height: 12, flexDirection: 'row', borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.soft },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  areaTrack: { height: 7, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.soft },
});

