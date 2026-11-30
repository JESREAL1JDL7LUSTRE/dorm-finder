import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from './tokens';
import { useReducedMotion } from './use-reduced-motion';

export type BottomNavVariant = 'pill' | 'dock' | 'segmented';
type Destination = { label: string; icon: (color: string) => ReactNode };
type TabIndex = 0 | 1 | 2;
const indexes = [0, 1, 2] as const;
const pillTabHeight = 50;
const pillPadding = 5;
const pillBorder = 1;
export const floatingPillHeight = pillTabHeight + 2 * (pillPadding + pillBorder);

type NavigationProps = {
  destinations: readonly [Destination, Destination, Destination];
  active: TabIndex;
  onChange: (index: TabIndex) => void;
};

export function BottomNavigation({ variant, ...props }: NavigationProps & { variant: BottomNavVariant }) {
  if (variant === 'pill') return <FloatingPill {...props} />;

  const { destinations, active, onChange } = props;
  const segmented = variant === 'segmented';

  return (
    <View accessibilityRole="tablist" style={[styles.bar, styles[variant]]}>
      {indexes.map((index) => {
        const { icon, label } = destinations[index];
        const selected = active === index;
        const foreground = selected ? colors.accent : colors.muted;
        return (
          <Pressable key={label} accessibilityRole="tab" accessibilityLabel={label}
            accessibilityState={{ selected }} onPress={() => onChange(index)}
            style={({ pressed }) => [
              styles.tab,
              segmented && styles.segmentTab, segmented && selected && styles.activeSegment, pressed && styles.pressed,
            ]}>
            <View style={[styles.icon, variant === 'dock' && selected && styles.dockIcon]}>
              {icon(foreground)}
            </View>
            <Text style={[styles.label, { color: foreground }]}>{label}</Text>
            {variant === 'dock' && <View style={[styles.indicator, selected && styles.activeIndicator]} />}
          </Pressable>
        );
      })}
    </View>
  );
}

function FloatingPill({ destinations, active, onChange }: NavigationProps) {
  const [width, setWidth] = useState(0);
  const reduceMotion = useReducedMotion();
  const [position] = useState(() => new Animated.Value(active));

  useEffect(() => {
    if (reduceMotion) {
      position.setValue(active);
      return;
    }
    const animation = Animated.timing(position, {
      toValue: active,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [active, position, reduceMotion]);

  const step = width / indexes.length;
  const translateX = position.interpolate({ inputRange: [0, 2], outputRange: [0, 2 * step] });

  return (
    <View style={styles.pill}>
      <View accessibilityRole="tablist" onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.pillTrack}>
        {width > 0 && <Animated.View pointerEvents="none" testID="floating-pill-highlight"
          style={[styles.highlight, { width: step, transform: [{ translateX }] }]} />}
        {indexes.map((index) => {
          const { icon, label } = destinations[index];
          const opacity = position.interpolate({
            inputRange: [index - 0.42, index - 0.18, index + 0.18, index + 0.42],
            outputRange: [0, 1, 1, 0],
            extrapolate: 'clamp',
          });
          return (
            <Pressable key={label} accessibilityRole="tab" accessibilityLabel={label}
              accessibilityState={{ selected: index === active }} onPress={() => onChange(index)}
              style={({ pressed }) => [styles.pillTab, pressed && styles.pressed]}>
              <View aria-hidden style={styles.icon}>
                {icon(colors.ink)}
                {width > 0 && <Animated.View pointerEvents="none" style={[styles.overlayIcon, { opacity }]}>
                  {icon(colors.surface)}
                </Animated.View>}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { width: '100%', flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.line },
  pill: { width: '100%', borderRadius: radius.pill, backgroundColor: colors.surface, padding: pillPadding,
    borderWidth: pillBorder, borderColor: 'rgba(0, 0, 0, 0.08)',
    shadowColor: '#000', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.12, shadowRadius: 9, elevation: 4 },
  dock: { borderRadius: radius.panel, backgroundColor: colors.surface, paddingVertical: 5 },
  segmented: { borderRadius: radius.panel, backgroundColor: colors.soft, padding: 5, gap: 3 },
  tab: { flex: 1, minHeight: 55, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: 14 },
  pillTrack: { flexDirection: 'row', position: 'relative' },
  pillTab: { flex: 1, minHeight: pillTabHeight, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  highlight: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.pill, backgroundColor: colors.accent },
  segmentTab: { paddingVertical: 5, borderWidth: 1, borderColor: 'transparent' },
  activeSegment: { backgroundColor: colors.surface, borderColor: colors.line },
  pressed: { opacity: 0.72 },
  icon: { alignItems: 'center', justifyContent: 'center', width: 32, height: 27, borderRadius: radius.pill },
  overlayIcon: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  dockIcon: { width: 46, backgroundColor: colors.soft },
  label: { fontSize: 12, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
  indicator: { width: 14, height: 3, borderRadius: 2, backgroundColor: 'transparent' },
  activeIndicator: { backgroundColor: colors.accent },
});
