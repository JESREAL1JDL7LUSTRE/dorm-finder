import { colors, radius, space } from '@dorm/ui';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View, type KeyDownEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import type { UsageBucket, UsageMetric, UsagePoint } from './usage-data';

const height = 168;
const plotTop = 12;
const plotBottom = height - 12;
const edge = 4;
const tooltipWidth = 132;
const manila = { timeZone: 'Asia/Manila' };
const date = new Intl.DateTimeFormat('en-PH', { ...manila, month: 'short', day: 'numeric' });
const time = new Intl.DateTimeFormat('en-PH', { ...manila, hour: 'numeric', minute: '2-digit' });
const month = new Intl.DateTimeFormat('en-PH', { ...manila, month: 'short', year: 'numeric' });
const year = new Intl.DateTimeFormat('en-PH', { ...manila, year: 'numeric' });
const axisFormats = { hour: time, day: date, month, year };
const compact = new Intl.NumberFormat('en-PH', { notation: 'compact' });

export function UsageLine({ points, metric, bucket, label }: {
  points: UsagePoint[]; metric: UsageMetric; bucket: UsageBucket; label: string;
}) {
  const [width, setWidth] = useState(0);
  const [selection, setSelection] = useState<number>();
  const last = points.length - 1;
  const selected = Math.max(0, Math.min(last, selection ?? last));
  const values = points.map((point) => point[metric]);
  const peak = Math.max(1, ...values);
  const unit = Math.max(1, 10 ** Math.floor(Math.log10(peak / 4)));
  const step = Math.ceil(peak / (4 * unit)) * unit;
  const ticks = [4 * step, 3 * step, 2 * step, step, 0];
  const y = (value: number) => plotBottom - (value / (4 * step)) * (plotBottom - plotTop);
  const plotWidth = Math.max(1, width - 2 * edge);
  const x = (index: number) => last === 0 ? width / 2 : edge + index / last * plotWidth;
  const path = values.map((value, index) => `${index === 0 ? 'M' : 'L'}${x(index)},${y(value)}`).join(' ');
  const activeDate = new Date(points[selected].at);
  const format = axisFormats[bucket];
  const activeLabel = bucket === 'hour' ? date.format(activeDate) + ' · ' + time.format(activeDate) : format.format(activeDate);
  const valueText = `${activeLabel}, ${values[selected].toLocaleString()} ${label.toLowerCase()}`;

  function inspect(locationX: number) {
    if (!Number.isFinite(locationX) || width <= 0) return;
    setSelection(Math.max(0, Math.min(last, Math.round((locationX - edge) / plotWidth * last))));
  }

  function onKeyDown(event: KeyDownEvent) {
    const { key } = event.nativeEvent;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return;
    event.preventDefault();
    const next = key === 'Home' ? 0 : key === 'End' ? last : selected + (key === 'ArrowRight' ? 1 : -1);
    setSelection(Math.max(0, Math.min(last, next)));
  }

  return (
    <View style={styles.axes}>
      <View style={styles.scale} aria-hidden>
        {ticks.map((value) => <Text key={value} style={[styles.tick, { top: y(value) - 6 }]}>{compact.format(value)}</Text>)}
      </View>
      <View style={styles.content}>
        <View style={styles.plot} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          accessible accessibilityRole="adjustable" accessibilityLabel={label}
          aria-valuemin={0} aria-valuemax={last} aria-valuenow={selected} aria-valuetext={valueText}
          tabIndex={Platform.OS === 'web' ? 0 : undefined} onKeyDown={onKeyDown}
          accessibilityActions={[{ name: 'increment', label: 'Next point' }, { name: 'decrement', label: 'Previous point' }]}
          onAccessibilityAction={(event) => {
            const delta = event.nativeEvent.actionName === 'increment' ? 1 : -1;
            setSelection(Math.max(0, Math.min(last, selected + delta)));
          }}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(event) => inspect(event.nativeEvent.locationX)}
          onResponderMove={(event) => inspect(event.nativeEvent.locationX)}
          onResponderTerminationRequest={() => true}
          onPointerMove={(event) => {
            if (event.nativeEvent.pointerType === 'mouse') inspect(event.nativeEvent.offsetX);
          }}>
          {width > 0 && (
            <View pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden>
              <Svg width={width} height={height}>
                <Defs><LinearGradient id="usageFill" x1="0%" y1="0%" x2="0%" y2="100%">
                  <Stop offset="0%" stopColor={colors.accent} stopOpacity={0.2} />
                  <Stop offset="100%" stopColor={colors.accent} stopOpacity={0.025} />
                </LinearGradient></Defs>
                {ticks.map((value) => <Line key={value} x1={0} x2={width} y1={y(value)} y2={y(value)} stroke={colors.line} />)}
                <Path d={`${path} L${x(last)},${plotBottom} L${x(0)},${plotBottom} Z`} fill="url(#usageFill)" />
                <Path d={path} fill="none" stroke={colors.accent} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                <Line x1={x(selected)} x2={x(selected)} y1={plotTop} y2={plotBottom} stroke={colors.muted} strokeDasharray="3 4" />
                <Circle cx={x(selected)} cy={y(values[selected])} r={4.5} fill={colors.accent} stroke={colors.surface} strokeWidth={2} />
              </Svg>
              <View style={[styles.tooltip, { left: Math.max(0, Math.min(width - tooltipWidth, x(selected) - tooltipWidth / 2)) }]}>
                <Text style={styles.tooltipValue}>{values[selected].toLocaleString()}</Text>
                <Text style={styles.tooltipDate}>{activeLabel}</Text>
              </View>
            </View>
          )}
        </View>
        <View style={[styles.labels, last === 0 && styles.centeredLabel]} aria-hidden>
          {[...new Set([0, Math.floor(last / 2), last])].map((index) => <Text key={index} style={styles.label}>
            {format.format(new Date(points[index].at))}
          </Text>)}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  axes: { flexDirection: 'row', gap: space.xs },
  scale: { width: 28, height, position: 'relative' },
  tick: { position: 'absolute', right: 0, color: colors.muted, fontSize: 10, lineHeight: 12, fontVariant: ['tabular-nums'] },
  content: { flex: 1, minWidth: 0 },
  plot: { height, position: 'relative' },
  labels: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  centeredLabel: { justifyContent: 'center' },
  label: { color: colors.muted, fontSize: 10, fontVariant: ['tabular-nums'] },
  tooltip: { position: 'absolute', top: 0, width: tooltipWidth, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center',
    gap: 5, paddingHorizontal: 7, paddingVertical: 4, borderRadius: radius.control, backgroundColor: colors.ink },
  tooltipValue: { color: colors.surface, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  tooltipDate: { color: colors.soft, fontSize: 10 },
});
