import { MapMarker, colors, radius } from '@dorm/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, type Region } from 'react-native-maps';
import { defaultCenter, mapBounds, philippinesCenter, type LocationMapProps } from './map-pins';

export type { Coordinates } from './map-pins';

const nearbyDelta = 0.16;
const listingDelta = 0.025;

export default function LocationMap({ point, pins, selectedId, onSelect, onPick, onBoundsChange, height = 250, centerOn, userPosition, zoomRequest }: LocationMapProps) {
  const map = useRef<MapView>(null);
  const viewport = Boolean(onBoundsChange);
  const [initialRegion] = useState(() => {
    const { latitude, longitude } = centerOn ?? (viewport ? philippinesCenter : point ?? pins?.[0] ?? defaultCenter);
    if (viewport && !centerOn) return { latitude, longitude, latitudeDelta: 19, longitudeDelta: 14 };
    const delta = centerOn?.nearby ? nearbyDelta : listingDelta;
    return { latitude, longitude, latitudeDelta: delta, longitudeDelta: delta };
  });
  function report(region: Region) {
    onBoundsChange?.(mapBounds(region.latitude - region.latitudeDelta / 2, region.latitude + region.latitudeDelta / 2,
      region.longitude - region.longitudeDelta / 2, region.longitude + region.longitudeDelta / 2));
  }
  const fitPins = useCallback(() => {
    if (viewport || centerOn) return;
    if (pins && pins.length > 1) {
      map.current?.fitToCoordinates([...pins], {
        edgePadding: { top: 45, right: 40, bottom: 45, left: 40 }, animated: false,
      });
    } else if (pins?.length === 1) {
      map.current?.animateToRegion({ ...pins[0], latitudeDelta: listingDelta, longitudeDelta: listingDelta }, 0);
    }
  }, [pins, centerOn, viewport]);
  useEffect(fitPins, [fitPins]);
  const focusMap = useCallback(() => {
    if (!centerOn) return;
    const { latitude, longitude, nearby } = centerOn;
    const delta = nearby ? nearbyDelta : listingDelta;
    map.current?.animateToRegion({ latitude, longitude, latitudeDelta: delta, longitudeDelta: delta }, 0);
  }, [centerOn]);
  useEffect(focusMap, [focusMap]);
  useEffect(() => {
    if (!zoomRequest) return;
    let current = true;
    void map.current?.getCamera().then(({ zoom, altitude }) => {
      if (!current) return;
      map.current?.animateCamera({
        zoom: zoom === undefined ? undefined : Math.min(20, Math.max(2, zoom + zoomRequest.delta)),
        altitude: altitude === undefined ? undefined : altitude * 2 ** -zoomRequest.delta,
      }, { duration: 0 });
    }).catch(() => {});
    return () => { current = false; };
  }, [zoomRequest]);

  return (
    <View style={[styles.frame, { height }]}>
      <MapView ref={map} style={styles.map} onMapReady={() => { report(initialRegion); fitPins(); focusMap(); }}
        initialRegion={initialRegion} onRegionChangeComplete={onBoundsChange ? report : undefined}
        onPress={onPick ? (event) => onPick(event.nativeEvent.coordinate) : undefined}>
        {point && <Marker coordinate={point} title="Listing location"><MapMarker /></Marker>}
        {userPosition && <Marker coordinate={userPosition} title="Your location"><View style={styles.userDot} /></Marker>}
        {pins?.map((pin) => (
          <Marker key={pin.id} coordinate={pin} title={pin.taken ? pin.title + ' · Taken' : pin.title} zIndex={selectedId === pin.id ? 1 : 0}
            onPress={() => onSelect?.(pin.id)}>
            {pin.price ? <View style={[styles.pricePin, pin.taken && styles.takenPin, selectedId === pin.id && styles.activePin]}>
              <Text style={styles.price}>{'⌂ ' + pin.price}</Text>
            </View> : <MapMarker selected={selectedId === pin.id} />}
          </Marker>
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', borderRadius: radius.panel, overflow: 'hidden', backgroundColor: colors.soft },
  map: { flex: 1 },
  userDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.surface, backgroundColor: '#1a73e8' },
  pricePin: { backgroundColor: colors.accent, borderRadius: radius.pill, borderColor: colors.surface, borderWidth: 2,
    paddingHorizontal: 8, paddingVertical: 4 },
  activePin: { backgroundColor: colors.ink },
  takenPin: { backgroundColor: colors.muted },
  price: { color: colors.surface, fontSize: 12, fontWeight: '800' },
});
