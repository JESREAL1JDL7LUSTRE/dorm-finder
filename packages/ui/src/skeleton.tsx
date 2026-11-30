import type { ReactNode } from 'react';
import { StyleSheet, View, type DimensionValue } from 'react-native';
import { colors, space } from './tokens';

export function Skeleton({ label, children, gap = space.sm }: { label: string; children: ReactNode; gap?: number }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }} style={styles.stack}>
      <View aria-hidden style={{ gap }}>{children}</View>
    </View>
  );
}

export function SkeletonBlock({ width = '100%', height, cornerRadius = 6 }: {
  width?: DimensionValue; height: number; cornerRadius?: number;
}) {
  return <View aria-hidden style={[styles.block, { width, height, borderRadius: cornerRadius }]} />;
}

export function SkeletonLine({ width, lineHeight = 19 }: { width: DimensionValue; lineHeight?: number }) {
  return (
    <View style={[styles.line, { height: lineHeight }]}>
      <SkeletonBlock width={width} height={Math.round(lineHeight * 0.64)} />
    </View>
  );
}

export function listingPhotoHeight(height: number) {
  return Math.min(196, Math.max(135, Math.round(height * 0.22)));
}

const styles = StyleSheet.create({
  stack: { gap: space.sm },
  block: { backgroundColor: colors.soft },
  line: { justifyContent: 'center' },
});
