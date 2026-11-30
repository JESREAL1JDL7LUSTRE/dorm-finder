import Feather from '@expo/vector-icons/Feather';
import { Copy, ListingCard, ListingCardSkeleton, Skeleton, SkeletonBlock, SkeletonLine, colors, radius, space, useReducedMotion } from '@dorm/ui';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { priceLabel, type Listing } from './listing';
import { TakenBadge } from './taken-badge';

export function ListingRow({ listing, onPress, children, hidePrice = false }: {
  listing: Listing; onPress: () => void; children?: React.ReactNode; hidePrice?: boolean;
}) {
  const rent = priceLabel(listing.monthly_rent);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={'Open ' + listing.title} onPress={onPress}
      accessibilityHint={listing.is_taken ? 'This listing is taken.' : undefined}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {listing.photos[0] ? <Image source={listing.photos[0]} style={styles.thumbnail} resizeMode="cover" />
        : <View style={styles.thumbnail}><Feather name="image" size={18} color={colors.muted} /></View>}
      <View style={styles.rowText}>
        <Text style={styles.name}>{listing.title}</Text>
        <View style={styles.rowMeta}>
          <View style={styles.rowLocation}><Copy>{listing.address}</Copy></View>
          {rent && !hidePrice && <Text style={styles.rent}>{rent}</Text>}
        </View>
        {(listing.is_taken || children) && <View style={styles.rowTags}>
          {listing.is_taken && <TakenBadge />}
          {children}
        </View>}
      </View>
      <Feather name="chevron-right" size={18} color={colors.muted} aria-hidden />
    </Pressable>
  );
}

export function ListingRowsSkeleton({ label, count = 3, gap = 9, hidePrice = false, showStatus = false }: {
  label: string; count?: number; gap?: number; hidePrice?: boolean; showStatus?: boolean;
}) {
  return (
    <Skeleton label={label}>
      <View style={{ gap }}>
        {Array.from({ length: count }, (_, index) => (
          <ListingRowPlaceholder key={index} hidePrice={hidePrice} showStatus={showStatus} />
        ))}
      </View>
    </Skeleton>
  );
}

export function ListingRowPlaceholder({ hidePrice = false, showStatus = false }: { hidePrice?: boolean; showStatus?: boolean }) {
  return (
    <View style={styles.row}>
      <View style={styles.thumbnail} />
      <View style={styles.rowText}>
        <SkeletonLine width="64%" lineHeight={20} />
        <View style={styles.rowMeta}>
          <View style={styles.rowLocation}><SkeletonLine width="77%" /></View>
          {!hidePrice && <SkeletonLine width={86} lineHeight={16} />}
        </View>
        {showStatus && <SkeletonBlock width={69} height={20} cornerRadius={radius.pill} />}
      </View>
      <SkeletonBlock width={8} height={12} />
    </View>
  );
}

export function ListingCarouselSkeleton() {
  return (
    <View style={styles.carousel}>
      <ListingCardSkeleton label="Loading featured listings" />
      <View style={styles.dots} aria-hidden>
        {Array.from({ length: 5 }, (_, index) => (
          <View key={index} style={styles.dotButton}>
            <SkeletonBlock width={index === 0 ? 20 : 7} height={7} cornerRadius={radius.pill} />
          </View>
        ))}
      </View>
    </View>
  );
}

const webSnap = { width: '100%', scrollSnapType: 'x mandatory' } as const;
const webSlide = { flexShrink: 0, scrollSnapAlign: 'start' } as const;

export function ListingCarousel({ listings, onOpen, onEndReached, autoAdvance = false }: {
  listings: Listing[]; onOpen: (id: string) => void; onEndReached?: () => void; autoAdvance?: boolean;
}) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const [slide, setSlide] = useState(0);
  const [touching, setTouching] = useState(false);
  const [controlFocused, setControlFocused] = useState(false);
  const [foreground, setForeground] = useState(() => AppState.currentState === 'active' || AppState.currentState == null);
  const reduceMotion = useReducedMotion();
  const selected = Math.max(0, Math.min(slide, listings.length - 1));
  const firstDot = Math.max(0, Math.min(selected - 3, listings.length - 7));
  const stride = width + space.sm;
  const playing = autoAdvance && foreground && !reduceMotion && !touching && !controlFocused && width > 0 && listings.length > 1;

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!playing) return;
    const next = (selected + 1) % listings.length;
    const timer = setTimeout(() => {
      scroll.current?.scrollTo({ x: next * stride, y: 0, animated: next !== 0 });
    }, 2000);
    return () => clearTimeout(timer);
  }, [listings.length, playing, selected, stride]);

  function measure(event: LayoutChangeEvent) { setWidth(event.nativeEvent.layout.width); }

  return (
    <View style={styles.carousel} onLayout={measure}>
      {width > 0 && (
        <ScrollView ref={scroll} horizontal snapToInterval={stride} decelerationRate="fast" bounces={false}
          directionalLockEnabled nestedScrollEnabled style={Platform.OS === 'web' ? webSnap : undefined}
          onTouchStart={() => setTouching(true)}
          onTouchEnd={(event) => { if (!event.nativeEvent.touches.length) setTouching(false); }}
          onTouchCancel={() => setTouching(false)}
          showsHorizontalScrollIndicator={false} contentContainerStyle={styles.slides}
          onScroll={(event) => {
            const index = Math.round(event.nativeEvent.contentOffset.x / stride);
            setSlide(index);
            if (index >= listings.length - 2) onEndReached?.();
          }} scrollEventThrottle={32}>
          {listings.map((listing, index) => (
            <View key={listing.id} style={[{ width }, Platform.OS === 'web' && webSlide]} aria-hidden={index !== selected}
              importantForAccessibility={index === selected ? 'auto' : 'no-hide-descendants'}>
              <ListingCard title={listing.title} location={listing.address} price={priceLabel(listing.monthly_rent)}
                image={listing.photos[0]} onPress={() => onOpen(listing.id)} focusable={index === selected}
                onFocus={() => setControlFocused(true)} onBlur={() => setControlFocused(false)}>
                {listing.is_taken && <TakenBadge />}
              </ListingCard>
            </View>
          ))}
        </ScrollView>
      )}
      {listings.length > 1 && (
        <View style={styles.dots}>
          {listings.slice(firstDot, firstDot + 7).map(({ id, title }, offset) => {
            const index = firstDot + offset;
            return (
              <Pressable key={id} accessibilityLabel={'Show ' + title} accessibilityRole="button"
                onFocus={() => setControlFocused(true)} onBlur={() => setControlFocused(false)}
                accessibilityState={{ selected: index === selected }} onPress={() => {
                  scroll.current?.scrollTo({ x: index * stride, animated: false });
                  setSlide(index);
                }} style={styles.dotButton}>
                <View style={[styles.dot, index === selected && styles.activeDot]} />
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surface,
    borderColor: colors.line, borderWidth: 1, borderRadius: radius.panel, padding: 9 },
  thumbnail: { width: 62, height: 58, borderRadius: 11, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 3 },
  rowMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  rowLocation: { flexGrow: 1, flexShrink: 1, flexBasis: 110, minWidth: 0 },
  rowTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  name: { color: colors.ink, fontSize: 16, lineHeight: 20, fontWeight: '700' },
  rent: { color: colors.accent, fontSize: 13, lineHeight: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.65 },
  carousel: { width: '100%' },
  slides: { gap: space.sm },
  dots: { flexDirection: 'row', justifyContent: 'center', marginVertical: -8 },
  dotButton: { paddingHorizontal: 3, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 7, height: 7, borderRadius: radius.pill, backgroundColor: '#c7d5cd' },
  activeDot: { width: 20, backgroundColor: colors.accent },
});

