import { colors, radius, space } from '@dorm/ui';
import { useEffect, useRef, type ComponentRef } from 'react';
import { Platform, RefreshControl, ScrollView, StyleSheet, Text, View,
  type GestureResponderEvent, type ScrollViewProps } from 'react-native';

export type Refresh = { refreshing: boolean; onRefresh: () => void };
type RefreshScrollViewProps = Pick<ScrollViewProps,
  'children' | 'contentContainerStyle' | 'keyboardShouldPersistTaps' | 'nestedScrollEnabled' | 'scrollEnabled' | 'testID'> & {
  refresh?: Refresh;
  scrollKey?: object;
  onEndReached?: () => void;
};
const browserScroll = { flexGrow: 1, overscrollBehaviorY: 'contain' } as const;

export function RefreshScrollView({ children, refresh, scrollKey, onEndReached, ...props }: RefreshScrollViewProps) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const start = useRef<{ x: number; y: number } | undefined>(undefined);
  const measurements = useRef({ content: 0, viewport: 0 });
  const browserRefresh = Platform.OS === 'web' ? refresh : undefined;

  useEffect(() => {
    if (scrollKey === undefined) return;
    scroll.current?.scrollTo({ y: 0, animated: false });
    offset.current = 0;
    start.current = undefined;
  }, [scrollKey]);

  function loadIfContentFits() {
    const { content, viewport } = measurements.current;
    if (content > 0 && viewport > 0 && content <= viewport) onEndReached?.();
  }

  function startPull(event: GestureResponderEvent) {
    const { touches } = event.nativeEvent;
    start.current = offset.current <= 0 && touches.length === 1 && !browserRefresh?.refreshing
      ? { x: touches[0].pageX, y: touches[0].pageY } : undefined;
  }

  function finishPull(event: GestureResponderEvent) {
    const origin = start.current;
    start.current = undefined;
    const touch = event.nativeEvent.changedTouches[0];
    if (!origin || !touch || offset.current > 0) return;
    const distance = touch.pageY - origin.y;
    if (distance >= 68 && distance > Math.abs(touch.pageX - origin.x)) browserRefresh?.onRefresh();
  }

  return (
    <View style={styles.viewport}>
      <ScrollView {...props} ref={scroll} style={browserRefresh ? browserScroll : undefined}
        alwaysBounceVertical={Boolean(refresh)}
        refreshControl={refresh && Platform.OS !== 'web' ? (
          <RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh}
            colors={[colors.accent]} tintColor={colors.accent} />
        ) : undefined}
        scrollEventThrottle={browserRefresh || onEndReached ? 16 : undefined}
        onScroll={browserRefresh || onEndReached ? (event) => {
          const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
          const movingDown = contentOffset.y > offset.current;
          offset.current = contentOffset.y;
          if (movingDown && contentSize.height - layoutMeasurement.height - contentOffset.y <= 180) onEndReached?.();
        } : undefined}
        onLayout={onEndReached ? (event) => {
          measurements.current.viewport = event.nativeEvent.layout.height;
          loadIfContentFits();
        } : undefined}
        onContentSizeChange={onEndReached ? (_, height) => {
          measurements.current.content = height;
          loadIfContentFits();
        } : undefined}
        onTouchStart={browserRefresh ? startPull : undefined}
        onTouchEnd={browserRefresh ? finishPull : undefined}
        onTouchCancel={browserRefresh ? () => { start.current = undefined; } : undefined}>
        {children}
      </ScrollView>
      {browserRefresh?.refreshing && (
        <View pointerEvents="none" style={styles.refreshNotice} accessibilityLiveRegion="polite">
          <Text style={styles.refreshText}>Refreshing…</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: { flexGrow: 1, flexShrink: 1 },
  refreshNotice: { position: 'absolute', top: space.sm, alignSelf: 'center', backgroundColor: colors.surface,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, paddingHorizontal: space.sm, paddingVertical: space.xs },
  refreshText: { color: colors.accent, fontWeight: '700' },
});
