import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  AppState, Image, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, View, useWindowDimensions,
  type ImageSourcePropType,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { listingPhotoHeight } from './skeleton';
import { colors, radius, space } from './tokens';
import { useReducedMotion } from './use-reduced-motion';

type GalleryProps = { photos: ImageSourcePropType[]; title: string; autoAdvance?: boolean };
type PagerProps = GalleryProps & {
  initialIndex: number;
  onOpen?: (index: number) => void;
};

export function PhotoGallery({ photos, title, autoAdvance = false }: GalleryProps) {
  const reduceMotion = useReducedMotion();
  const [openedAt, setOpenedAt] = useState<number | null>(null);
  const [foreground, setForeground] = useState(() => AppState.currentState === 'active' || AppState.currentState == null);
  const close = () => setOpenedAt(null);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);

  return (
    <>
      <PhotoFrame>
        {photos.length ? <PhotoPager photos={photos} title={title} initialIndex={0} onOpen={setOpenedAt}
          autoAdvance={autoAdvance && foreground && !reduceMotion && openedAt === null} />
          : <Text style={styles.empty}>Photos unavailable</Text>}
      </PhotoFrame>
      {openedAt !== null && photos.length > 0 && (
        <Modal animationType="none" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
          <StatusBar barStyle="light-content" />
          <SafeAreaProvider style={styles.viewer}>
            <SafeAreaView style={styles.fill}>
              <View style={styles.viewerBar}>
                <Text numberOfLines={1} style={styles.viewerTitle}>{title}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Close photos" onPress={close}
                  style={({ pressed }) => [styles.control, pressed && styles.pressed]}>
                  <Text aria-hidden style={styles.symbol}>×</Text>
                </Pressable>
              </View>
              <PhotoPager photos={photos} title={title} initialIndex={openedAt} />
            </SafeAreaView>
          </SafeAreaProvider>
        </Modal>
      )}
    </>
  );
}

function PhotoFrame({ children }: { children?: ReactNode }) {
  const { height } = useWindowDimensions();
  return <View style={[styles.frame, { height: listingPhotoHeight(height) }]}>{children}</View>;
}

export function PhotoGallerySkeleton() {
  return <PhotoFrame />;
}

function PhotoPager({ initialIndex, ...props }: PagerProps) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(initialIndex);
  const active = Math.min(index, props.photos.length - 1);

  return (
    <View style={styles.fill} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && <PhotoPages key={width} {...props} width={width} active={active} onChange={setIndex} />}
    </View>
  );
}

function PhotoPages({ photos, title, onOpen, autoAdvance, width, active, onChange }: Omit<PagerProps, 'initialIndex'> & {
  width: number; active: number; onChange: (index: number) => void;
}) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [initialOffset] = useState(() => ({ x: active * width, y: 0 }));
  const positioned = useRef(false);
  const [touching, setTouching] = useState(false);
  const [focused, setFocused] = useState(false);
  const fullSize = !onOpen;
  const multiple = photos.length > 1;

  useEffect(() => {
    if (!autoAdvance || !multiple || touching || focused) return;
    const next = (active + 1) % photos.length;
    const timer = setTimeout(() => {
      scroll.current?.scrollTo({ x: width * next, y: 0, animated: next !== 0 });
    }, 2000);
    return () => clearTimeout(timer);
  }, [active, autoAdvance, focused, multiple, photos.length, touching, width]);

  return (
    <>
      <ScrollView ref={scroll} horizontal pagingEnabled directionalLockEnabled nestedScrollEnabled
        scrollEnabled={multiple} showsHorizontalScrollIndicator={false} bounces={false}
        contentOffset={initialOffset} scrollEventThrottle={16}
        onTouchStart={() => setTouching(true)}
        onTouchEnd={(event) => { if (event.nativeEvent.touches.length === 0) setTouching(false); }}
        onTouchCancel={() => setTouching(false)}
        onContentSizeChange={() => {
          if (positioned.current) return;
          positioned.current = true;
          // React Native Web positions the viewport with scrollTo after measuring its content.
          if (initialOffset.x) scroll.current?.scrollTo({ ...initialOffset, animated: false });
        }}
        onScroll={(event) => {
          const page = Math.round(event.nativeEvent.contentOffset.x / width);
          onChange(Math.min(photos.length - 1, Math.max(0, page)));
        }}
        style={styles.fill} testID={fullSize ? 'full-photo-pager' : 'listing-photo-pager'}>
        {photos.map((source, index) => {
          const label = title + ', photo ' + (index + 1) + ' of ' + photos.length;
          const photo = <Image source={source} accessible={fullSize} accessibilityLabel={label}
            resizeMode={fullSize ? 'contain' : 'cover'} style={styles.image} />;
          return (
            <View key={index} style={[styles.slide, { width }]} aria-hidden={index !== active}
              importantForAccessibility={index === active ? 'auto' : 'no-hide-descendants'}>
              {onOpen ? (
                <Pressable accessibilityRole="button" accessibilityLabel={'Open ' + label + ' full screen'}
                  focusable={index === active} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
                  onPress={() => onOpen(index)} style={styles.fill}>{photo}</Pressable>
              ) : photo}
            </View>
          );
        })}
      </ScrollView>
      {onOpen && (
        <View pointerEvents="none" aria-hidden style={styles.expand}>
          <View style={[styles.arrowHead, styles.topLeft]} />
          <View style={[styles.arrowHead, styles.bottomRight]} />
          <View style={[styles.arrowShaft, styles.topShaft]} />
          <View style={[styles.arrowShaft, styles.bottomShaft]} />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: radius.panel, overflow: 'hidden', backgroundColor: colors.soft },
  fill: { flex: 1 },
  slide: { height: '100%' },
  image: { width: '100%', height: '100%' },
  empty: { textAlign: 'center', textAlignVertical: 'center', alignSelf: 'center', marginVertical: 'auto',
    color: colors.muted, fontSize: 13 },
  viewer: { flex: 1, backgroundColor: '#101311' },
  viewerBar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm },
  viewerTitle: { flex: 1, color: colors.surface, fontSize: 15, fontWeight: '700' },
  control: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.pill, backgroundColor: '#101311bb' },
  pressed: { opacity: 0.7 },
  symbol: { color: colors.surface, fontSize: 30, lineHeight: 34, includeFontPadding: false },
  expand: { position: 'absolute', top: space.sm, right: space.sm, width: 18, height: 18 },
  arrowHead: { position: 'absolute', width: 7, height: 7, borderColor: colors.surface },
  topLeft: { top: 0, left: 0, borderTopWidth: 2, borderLeftWidth: 2 },
  bottomRight: { bottom: 0, right: 0, borderBottomWidth: 2, borderRightWidth: 2 },
  arrowShaft: { position: 'absolute', width: 10, height: 2, backgroundColor: colors.surface, transform: [{ rotate: '45deg' }] },
  topShaft: { top: 4, left: 0 },
  bottomShaft: { bottom: 4, right: 0 },
});
