import type { ReactNode } from 'react';
import {
  ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions,
  type ImageSourcePropType, type PressableProps, type TextInputProps,
} from 'react-native';
import { colors, radius, space } from './tokens';
import { listingPhotoHeight, Skeleton, SkeletonLine } from './skeleton';

export { colors, radius, space };
export { BottomNavigation, floatingPillHeight, type BottomNavVariant } from './bottom-navigation';
export { PhotoGallery, PhotoGallerySkeleton } from './photo-gallery';
export { Skeleton, SkeletonBlock, SkeletonLine } from './skeleton';
export { useReducedMotion } from './use-reduced-motion';

export function Heading({ children, size = 'section', accessibilityLevel }: {
  children: ReactNode; size?: 'hero' | 'section' | 'card'; accessibilityLevel?: 1 | 2 | 3;
}) {
  const { width } = useWindowDimensions();
  const level = accessibilityLevel ?? (size === 'hero' ? 1 : size === 'card' ? 3 : 2);
  const compact = size === 'hero' && (width < 360 ? styles.heroSmall : width < 480 && styles.heroCompact);
  return <Text accessibilityRole="header" aria-level={level} style={[styles.heading, styles[size], compact]}>{children}</Text>;
}

export function Copy({ children }: { children: ReactNode }) {
  return <Text style={styles.copy}>{children}</Text>;
}

export function Button({ label, onPress, tone = 'primary', busy = false, disabled = false, stretch = false }: {
  label: string; onPress: () => void; tone?: 'primary' | 'secondary' | 'plain'; busy?: boolean; disabled?: boolean;
  stretch?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [styles.button, tone === 'primary' ? styles.primary : tone === 'secondary' ? styles.secondary : null,
        stretch && styles.stretch,
        (pressed || disabled || busy) && styles.dim]}>
      {busy && <ActivityIndicator color={tone === 'primary' ? colors.surface : colors.accent} />}
      <Text style={[styles.buttonText, tone === 'primary' && styles.inverse]}>{label}</Text>
    </Pressable>
  );
}

export function ButtonSkeleton({ stretch = false }: { stretch?: boolean }) {
  return <View aria-hidden style={[styles.button, styles.buttonSkeleton, stretch && styles.stretch]} />;
}

export function Field({ label, error, leadingIcon, trailingControl, loading = false, ...props }: TextInputProps & {
  label: string; error?: string; leadingIcon?: ReactNode; trailingControl?: ReactNode; loading?: boolean;
}) {
  const input = (
    <View style={trailingControl ? styles.inputSlot : undefined}>
      <TextInput {...props} accessibilityLabel={label} placeholderTextColor={colors.muted}
        style={[styles.input, leadingIcon ? styles.inputWithIcon : undefined, props.multiline && styles.multiline,
          trailingControl ? styles.groupedInput : error ? styles.invalid : undefined, props.style]} />
      {leadingIcon && <View pointerEvents="none" style={styles.leadingIcon}>{leadingIcon}</View>}
    </View>
  );
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {loading ? (
        <View style={[styles.input, styles.inputSkeleton]}>
          <Skeleton label={'Loading ' + label}><SkeletonLine width="58%" /></Skeleton>
        </View>
      ) : trailingControl ? (
        <View style={[styles.inputGroup, error ? styles.invalid : undefined]}>
          {input}
          {trailingControl}
        </View>
      ) : input}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function Message({ title, detail, kind = 'empty', action }: {
  title: string; detail?: string; kind?: 'empty' | 'error'; action?: ReactNode;
}) {
  return (
    <View style={styles.message} accessibilityLiveRegion="polite">
      <Text accessibilityRole={kind === 'error' ? 'alert' : undefined} style={styles.label}>{title}</Text>
      {detail && <Copy>{detail}</Copy>}
      {action}
    </View>
  );
}

const statusLabels = { draft: 'Draft', pending: 'In review', approved: 'Published', rejected: 'Changes requested' };
export type ListingStatus = keyof typeof statusLabels;

export function Status({ status }: { status: ListingStatus }) {
  return <Text style={[styles.status, status === 'pending' && styles.pending]}>{statusLabels[status]}</Text>;
}

export type ListingCardLayout = 'location-rent' | 'title-rent' | 'rent-strip';

export function ListingCard({ title, location, price, image, onPress, children, layout = 'location-rent', ...focusProps }: {
  title: string; location: string; price?: string; image?: ImageSourcePropType; onPress: () => void; children?: ReactNode;
  layout?: ListingCardLayout;
} & Pick<PressableProps, 'focusable' | 'onFocus' | 'onBlur'>) {
  const { height } = useWindowDimensions();
  const photoHeight = listingPhotoHeight(height);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={['View ' + title, location, price].filter(Boolean).join(', ')}
      {...focusProps} onPress={onPress} style={({ pressed }) => [styles.listingCard, pressed && styles.dim]}>
      <View style={[styles.photoFrame, { height: photoHeight }]}>
        {image
          ? <Image source={image} resizeMode="cover" style={styles.photo} />
          : <Copy>Photo unavailable</Copy>}
      </View>
      <ListingCardBody layout={layout} title={<Text style={styles.cardTitle}>{title}</Text>} location={<Copy>{location}</Copy>}
        price={price ? <Text style={styles.price}>{price}</Text> : null}>
        {children}
      </ListingCardBody>
    </Pressable>
  );
}

export function ListingCardSkeleton({ label = 'Loading listing' }: { label?: string }) {
  const { height } = useWindowDimensions();
  return (
    <Skeleton label={label}>
      <View style={styles.listingCard}>
        <View style={[styles.photoFrame, { height: listingPhotoHeight(height) }]} />
        <ListingCardBody layout="location-rent" title={<SkeletonLine width="64%" lineHeight={20} />}
          location={<SkeletonLine width="62%" />} price={<SkeletonLine width={100} lineHeight={16} />} />
      </View>
    </Skeleton>
  );
}

function ListingCardBody({ layout, title, location, price, children }: {
  layout: ListingCardLayout; title: ReactNode; location: ReactNode; price: ReactNode; children?: ReactNode;
}) {
  return (
    <View style={styles.cardBody}>
      {layout === 'title-rent' && price ? (
        <View style={styles.cardRow}><View style={styles.flexText}>{title}</View>{price}</View>
      ) : title}
      {layout === 'location-rent' ? (
        <View style={styles.cardRow}><View style={styles.flexText}>{location}</View>{price}</View>
      ) : location}
      {layout === 'rent-strip' && price && <View style={styles.cardRentStrip}>{price}</View>}
      {children}
    </View>
  );
}

export function MapMarker({ selected = false }: { selected?: boolean }) {
  return <View accessible accessibilityLabel="Listing location" style={[styles.marker, selected && styles.selectedMarker]}>
    <View style={styles.markerCenter} />
  </View>;
}

const styles = StyleSheet.create({
  heading: { color: colors.ink, fontWeight: '800' },
  hero: { fontSize: 46, lineHeight: 49, letterSpacing: -2.2 },
  heroCompact: { fontSize: 31, lineHeight: 34, letterSpacing: -1.6 },
  heroSmall: { fontSize: 31, lineHeight: 35, letterSpacing: -1.2 },
  section: { fontSize: 28, lineHeight: 34, letterSpacing: -0.7 },
  card: { fontSize: 17, lineHeight: 21, letterSpacing: -0.35, fontWeight: '700' },
  copy: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  button: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.control,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs },
  stretch: { flexGrow: 1, flexShrink: 1 },
  primary: { backgroundColor: colors.accent },
  buttonSkeleton: { backgroundColor: colors.soft },
  secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  dim: { opacity: 0.56 },
  buttonText: { color: colors.accent, fontWeight: '700', fontSize: 15, textAlign: 'center', flexShrink: 1 },
  inverse: { color: colors.surface },
  field: { gap: 5 },
  label: { color: colors.ink, fontWeight: '700', fontSize: 13 },
  input: { backgroundColor: colors.surface, color: colors.ink, fontSize: 14, paddingHorizontal: 11,
    paddingVertical: 10, minHeight: 44, borderRadius: 11, borderColor: colors.line, borderWidth: 1 },
  inputGroup: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 11, borderWidth: 1, borderColor: colors.line },
  inputSlot: { flex: 1, minWidth: 0 },
  groupedInput: { backgroundColor: 'transparent', borderWidth: 0 },
  inputWithIcon: { paddingLeft: 34 },
  inputSkeleton: { justifyContent: 'center' },
  leadingIcon: { position: 'absolute', left: 11, top: 0, bottom: 0, justifyContent: 'center' },
  multiline: { minHeight: 108, textAlignVertical: 'top' },
  invalid: { borderColor: colors.danger },
  error: { color: colors.danger, fontSize: 14 },
  message: { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: radius.panel,
    padding: space.lg, gap: space.sm, alignItems: 'flex-start' },
  status: { color: colors.accent, backgroundColor: colors.soft, paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: radius.pill, alignSelf: 'flex-start', fontSize: 11, lineHeight: 14, fontWeight: '700', overflow: 'hidden' },
  pending: { color: colors.ink, backgroundColor: colors.warm },
  photoFrame: { width: '100%', backgroundColor: colors.soft, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  photo: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  listingCard: { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: radius.panel, overflow: 'hidden' },
  cardBody: { paddingHorizontal: 13, paddingVertical: 11, gap: 3 },
  cardRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.xs },
  flexText: { flexGrow: 1, flexShrink: 1, flexBasis: 116, minWidth: 0 },
  cardRentStrip: { backgroundColor: colors.soft, borderRadius: radius.control, marginTop: 4,
    paddingHorizontal: space.sm, paddingVertical: space.xs },
  cardTitle: { color: colors.ink, fontSize: 16, lineHeight: 20, fontWeight: '700' },
  price: { color: colors.accent, fontWeight: '700', fontSize: 13, lineHeight: 16,
    fontVariant: ['tabular-nums'], flexShrink: 1 },
  marker: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accent, borderWidth: 2,
    borderColor: colors.surface, alignItems: 'center', justifyContent: 'center', elevation: 3 },
  selectedMarker: { backgroundColor: colors.ink, borderWidth: 3 },
  markerCenter: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.surface },
});

