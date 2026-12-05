import Feather from '@expo/vector-icons/Feather';
import { Button, ButtonSkeleton, Copy, Heading, Skeleton, SkeletonBlock, SkeletonLine, colors, radius, space } from '@dorm/ui';
import { useMemo, useState, type ReactNode } from 'react';
import { Image, PanResponder, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RefreshScrollView, type Refresh } from '../../refresh-scroll-view';
import { useNavClearance } from '../roles';
import { priceLabel, searchListings, type Listing } from './listing';
import LocationMap from './location-map';
import { MapLocationPrompt } from './map-location-prompt';
import { defaultCenter, distanceBetween, type Coordinates, type MapBounds } from './map-pins';
import type { useMapLocation } from './use-map-location';
import { searchMaxLength } from './use-search-state';

const webHandle = { alignSelf: 'stretch', touchAction: 'none' } as const;

export function ListingMap({ listings, onOpen, height = 390, loading = false, location, fill = false,
  refresh, notice, search, paging, onBoundsChange }: {
  listings: Listing[]; onOpen?: (id: string) => void; height?: number; loading?: boolean; fill?: boolean;
  location?: ReturnType<typeof useMapLocation>;
  refresh?: Refresh; notice?: ReactNode;
  search?: { value: string; onChange: (value: string) => void };
  paging?: { scrollKey: object; onEndReached: () => void; footer: ReactNode };
  onBoundsChange?: (bounds: MapBounds) => void;
}) {
  const [localQuery, setLocalQuery] = useState('');
  const query = search?.value ?? localQuery;
  const serverSearch = Boolean(search);
  const [selectedId, setSelectedId] = useState<string>();
  const position = location?.position;
  const nearbyCenter = useMemo(() => position && { ...position, nearby: true }, [position]);
  const [focus, setFocus] = useState<{ center: Coordinates; origin?: Coordinates }>();
  const centerOn = focus && focus.origin === position ? focus.center : nearbyCenter;
  const mapReady = !location || location.ready;
  const [zoom, setZoom] = useState<{ delta: 1 | -1 }>();
  const [frameHeight, setFrameHeight] = useState(height);
  const insets = useSafeAreaInsets();
  const navClearance = useNavClearance();
  const searchTop = fill ? insets.top + 12 : 12;
  const [sheet, setSheet] = useState({ position: 0, dragStart: 0 });
  const collapsedHeight = 150 + navClearance;
  const dragRange = Math.max(0, frameHeight * 0.82 - collapsedHeight);
  const expanded = sheet.position > 0;

  function setExpanded(open: boolean) {
    setSheet({ position: open ? 1 : 0, dragStart: 0 });
  }

  const sheetGesture = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => Math.abs(gesture.dy) > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
    onPanResponderGrant: () => setSheet(({ position }) => ({ position, dragStart: position })),
    onPanResponderMove: (_, { dy }) => {
      if (!fill || dragRange === 0) return;
      setSheet(({ dragStart }) => ({ position: Math.max(0, Math.min(1, dragStart - dy / dragRange)), dragStart }));
    },
    onPanResponderRelease: (_, { dy }) => {
      if (fill || Math.abs(dy) < 28) return;
      setSheet({ position: dy < 0 ? 1 : 0, dragStart: 0 });
    },
  }), [fill, dragRange]);
  const results = useMemo(() => {
    const page = serverSearch ? listings : searchListings(listings, query);
    const found = page.map((listing) => ({ listing, km: position && distanceBetween(position, listing) }));
    if (position && !serverSearch) found.sort((a, b) => a.km! - b.km!);
    return found;
  }, [listings, position, query, serverSearch]);
  const pins = useMemo(() => results.map(({ listing: { id, title, latitude, longitude, monthly_rent, is_taken } }) =>
    ({ id, title, latitude, longitude, taken: is_taken, price: monthly_rent === null ? undefined :
      '₱' + (monthly_rent >= 1000 ? +(monthly_rent / 1000).toFixed(1) + 'k' : monthly_rent) })), [results]);
  const selected = results.find(({ listing }) => listing.id === selectedId) ?? results[0];
  const visible = expanded ? results : selected ? [selected] : [];

  return (
    <View style={[styles.section, fill && styles.fill]}
      onLayout={fill ? (event) => setFrameHeight(event.nativeEvent.layout.height) : undefined}>
      <View style={fill ? StyleSheet.absoluteFill : undefined}>
        {mapReady && <LocationMap pins={pins} selectedId={selected?.listing.id} onSelect={(id) => {
          setSelectedId(id);
          setExpanded(false);
        }} height={fill ? frameHeight : height} centerOn={centerOn} userPosition={position} zoomRequest={zoom}
          attributionTop={searchTop + 48} onBoundsChange={onBoundsChange} />}
        <View style={[styles.mapControls, { top: searchTop }]}>
          <View style={styles.search}>
            <Feather name="search" size={18} color={colors.muted} aria-hidden />
            <TextInput accessibilityLabel="Search nearby places" placeholder="Search nearby places…" placeholderTextColor={colors.muted}
              value={query} onChangeText={search?.onChange ?? setLocalQuery} maxLength={searchMaxLength} style={styles.input} />
          </View>
        </View>
        <View style={[styles.mapButtons, { top: searchTop + 55 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={location ? 'Use my location' : 'Recenter map'}
            accessibilityState={{ busy: location?.locating, disabled: !mapReady || location?.locating }}
            disabled={!mapReady || location?.locating}
            onPress={() => location ? void location.locate() : setFocus({ center: { ...defaultCenter }, origin: position })} style={styles.locate}>
            <Feather name="crosshair" size={20} color={colors.accent} aria-hidden />
          </Pressable>
          <View style={styles.zoom}>
            {([1, -1] as const).map((delta) => (
              <Pressable key={delta} accessibilityRole="button" accessibilityLabel={delta === 1 ? 'Zoom in' : 'Zoom out'}
                disabled={!mapReady} onPress={() => setZoom({ delta })} style={[styles.zoomButton, delta === 1 && styles.zoomDivider]}>
                <Feather name={delta === 1 ? 'plus' : 'minus'} size={17} color={colors.ink} aria-hidden />
              </Pressable>
            ))}
          </View>
        </View>
      </View>
      <View style={[styles.sheet, fill && styles.overlaySheet, fill && { height: collapsedHeight + sheet.position * dragRange }]}>
        <View {...sheetGesture.panHandlers} style={Platform.OS === 'web' ? webHandle : undefined}>
          <Pressable accessibilityRole="button" accessibilityLabel={expanded ? 'Collapse nearby places' : 'Expand nearby places'}
            accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)} style={styles.handle}>
            <View style={styles.grip} />
            <View style={styles.header}>
              <Heading size="card">Nearby places</Heading>
              <View style={styles.handleActions}>
                {loading ? <SkeletonLine width={53} /> :
                  <Copy>{results.length + (results.length === 1 ? ' place' : ' places') + (position ? ' · Nearest first' : '')}</Copy>}
                <Feather name={expanded ? 'chevron-down' : 'chevron-up'} size={19} color={colors.accent} aria-hidden />
              </View>
            </View>
          </Pressable>
        </View>
        <RefreshScrollView key={expanded ? 'expanded' : 'collapsed'} testID="map-results" scrollKey={paging?.scrollKey}
          onEndReached={expanded ? paging?.onEndReached : undefined}
          scrollEnabled={!fill || expanded} nestedScrollEnabled keyboardShouldPersistTaps="handled" refresh={expanded ? refresh : undefined}
          contentContainerStyle={[styles.sheetBody, fill && expanded && { paddingBottom: navClearance + space.sm }]}>
        {notice}
        {location?.message ? <Copy>{location.message}</Copy> : null}
        {location?.locating && <Copy>Finding your location…</Copy>}
        {loading && <MapResultsSkeleton expanded={expanded} withActions={Boolean(onOpen)} />}
        {!loading && results.length === 0 && <Copy>{query.trim() ? 'No places match your search in this area.' : 'No places here. Move the map or zoom out.'}</Copy>}
        {visible.map(({ listing, km }) => (
          <View key={listing.id} style={[styles.place, selected?.listing.id === listing.id && styles.selectedPlace]}>
            {position && results[0]?.listing.id === listing.id && <Text style={styles.badge}>Nearest to you</Text>}
            <Pressable accessibilityRole="button" accessibilityLabel={'Open ' + listing.title} onPress={() => {
                if (onOpen) { onOpen(listing.id); return; }
                setSelectedId(listing.id);
                setFocus({ center: { latitude: listing.latitude, longitude: listing.longitude }, origin: position });
              }} style={styles.placeInfo}>
              {listing.photos[0] ? <Image source={listing.photos[0]} style={styles.thumb} resizeMode="cover" />
                : <View style={styles.thumb} />}
              <View style={styles.placeText}>
                <Text style={styles.placeTitle}>{listing.title}</Text>
                <Copy>{listing.address}</Copy>
                <Text style={styles.price}>{priceLabel(listing.monthly_rent)}</Text>
              </View>
              <Text style={[styles.badge, listing.is_taken && styles.taken]}>{listing.is_taken ? 'Taken' : 'Available'}</Text>
            </Pressable>
            {km !== undefined && <Copy>{(km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km') + ' away'}</Copy>}
            {expanded && onOpen && <View style={styles.placeActions}>
              <Button stretch label="View details" onPress={() => onOpen(listing.id)} />
              <Button stretch label="Show on map" tone="secondary" onPress={() => {
                setSelectedId(listing.id);
                setFocus({ center: { latitude: listing.latitude, longitude: listing.longitude }, origin: position });
                setExpanded(false);
              }} />
            </View>}
          </View>
        ))}
        {expanded && paging?.footer}
        </RefreshScrollView>
      </View>
      {location?.showPrompt && <MapLocationPrompt onLocate={() => void location.locate()} onBrowse={location.browse} />}
    </View>
  );
}

function MapResultsSkeleton({ expanded, withActions }: { expanded: boolean; withActions: boolean }) {
  return (
    <Skeleton label="Loading map listings" gap={10}>
      {Array.from({ length: expanded ? 3 : 1 }, (_, index) => (
        <View key={index} style={[styles.place, index === 0 && styles.selectedPlace]}>
          <View style={styles.placeInfo}>
            <View style={styles.thumb} />
            <View style={styles.placeText}>
              <SkeletonLine width="78%" lineHeight={18} />
              <SkeletonLine width="92%" />
              <SkeletonLine width="65%" lineHeight={16} />
            </View>
            <SkeletonBlock width={60} height={19} cornerRadius={radius.pill} />
          </View>
          {expanded && withActions && <View style={styles.placeActions}>
            <ButtonSkeleton stretch />
            <ButtonSkeleton stretch />
          </View>}
        </View>
      ))}
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.xs },
  fill: { flex: 1, minHeight: 320, overflow: 'hidden' },
  mapControls: { position: 'absolute', left: 14, right: 14, zIndex: 2 },
  search: { alignItems: 'center', flexDirection: 'row', gap: 8, paddingHorizontal: 14,
    backgroundColor: colors.surface, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.ink, elevation: 3 },
  input: { flex: 1, minHeight: 42, color: colors.ink, fontSize: 13 },
  mapButtons: { position: 'absolute', right: 14, gap: 8 },
  locate: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface,
    borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.ink, elevation: 3 },
  zoom: { borderRadius: 14, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.surface, overflow: 'hidden', elevation: 3 },
  zoomButton: { height: 36, width: 38, alignItems: 'center', justifyContent: 'center' },
  zoomDivider: { borderBottomWidth: 1, borderColor: colors.line },
  sheet: { backgroundColor: colors.canvas, marginTop: -32, zIndex: 3,
    borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1.5, borderColor: colors.ink, overflow: 'hidden' },
  overlaySheet: { position: 'absolute', left: 0, right: 0, bottom: 0, marginTop: 0 },
  handle: { minHeight: 60, gap: 10, paddingHorizontal: 18, paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.line },
  grip: { alignSelf: 'center', backgroundColor: '#9fb2aa', width: 44, height: 4, borderRadius: radius.pill },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.xs },
  handleActions: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  sheetBody: { gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  place: { padding: 9, gap: 5, backgroundColor: colors.surface, borderWidth: 1,
    borderColor: colors.line, borderRadius: 18 },
  selectedPlace: { borderColor: colors.accent, backgroundColor: '#f3faf6' },
  badge: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 3,
    backgroundColor: colors.soft, color: colors.accent, fontSize: 11, fontWeight: '700', overflow: 'hidden' },
  taken: { backgroundColor: colors.warm, color: colors.ink },
  placeInfo: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  thumb: { width: 52, height: 52, borderRadius: 12, backgroundColor: colors.soft },
  placeText: { flex: 1 },
  placeTitle: { color: colors.ink, fontSize: 15, lineHeight: 18, fontWeight: '700' },
  price: { color: colors.accent, fontSize: 13, lineHeight: 16, fontWeight: '700' },
  placeActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

