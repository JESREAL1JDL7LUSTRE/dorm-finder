import { colors, radius } from '@dorm/ui';
import { circleMarker, divIcon, latLngBounds, layerGroup, map as createMap, marker as createMarker, tileLayer, type LeafletMouseEvent, type Map } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { defaultCenter, mapBounds, philippinesCenter, type Coordinates, type LocationMapProps } from './map-pins';

export type { Coordinates } from './map-pins';

const position = ({ latitude, longitude }: Coordinates): [number, number] => [latitude, longitude];
const nearbyZoom = 12;
const listingZoom = 16;

export default function LocationMap({ point, pins, selectedId, onSelect, onPick, height = 250, centerOn, userPosition, zoomRequest,
  attributionTop, onBoundsChange }: LocationMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<Map | null>(null);
  const initialized = useRef(false);
  const [initialCenter] = useState(centerOn);
  const viewport = Boolean(onBoundsChange);

  useEffect(() => {
    if (!container.current) return;
    const center = initialCenter ?? (viewport ? philippinesCenter : defaultCenter);
    const zoom = initialCenter ? (initialCenter.nearby ? nearbyZoom : listingZoom) : viewport ? 5 : 15;
    const instance = createMap(container.current, { scrollWheelZoom: false, zoomControl: !container.current.dataset.browse })
      .setView(position(center), zoom);
    tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).addTo(instance);
    const observer = new ResizeObserver(() => instance.invalidateSize({ animate: false }));
    observer.observe(container.current);
    map.current = instance;
    return () => {
      observer.disconnect();
      instance.remove();
      map.current = null;
      initialized.current = false;
    };
  }, [initialCenter, viewport]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !onBoundsChange) return;
    const report = () => {
      const bounds = instance.getBounds();
      onBoundsChange(mapBounds(bounds.getSouth(), bounds.getNorth(), bounds.getWest(), bounds.getEast()));
    };
    instance.on('moveend', report);
    report();
    return () => { instance.off('moveend', report); };
  }, [onBoundsChange]);

  useEffect(() => {
    const attribution = map.current?.attributionControl;
    if (!attribution || attributionTop === undefined) return;
    attribution.setPosition('topleft');
    const label = attribution.getContainer();
    if (label) label.style.marginTop = attributionTop + 'px';
  }, [attributionTop]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || viewport || centerOn) return;
    if (pins && pins.length > 1) {
      instance.fitBounds(latLngBounds(pins.map(position)), { padding: [36, 36], maxZoom: 16, animate: false });
    } else {
      const target = pins?.[0] ?? point;
      if (target && (!initialized.current || !instance.getBounds().contains(position(target)))) {
        instance.setView(position(target), 16, { animate: false });
      }
    }
    if (point || pins?.length) initialized.current = true;
  }, [pins, point, centerOn, viewport]);

  useEffect(() => {
    if (centerOn) map.current?.setView(position(centerOn), centerOn.nearby ? nearbyZoom : listingZoom, { animate: false });
  }, [centerOn]);

  useEffect(() => {
    if (zoomRequest) map.current?.setZoom((map.current?.getZoom() ?? 15) + zoomRequest.delta, { animate: false });
  }, [zoomRequest]);

  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    const layer = layerGroup().addTo(instance);
    if (point) {
      circleMarker(position(point), { fillColor: colors.accent, fillOpacity: 1, color: colors.surface,
        weight: 2, radius: 8, interactive: false }).addTo(layer);
    }
    if (userPosition) {
      circleMarker(position(userPosition), { fillColor: '#1a73e8', fillOpacity: 1, color: colors.surface,
        weight: 3, radius: 8, interactive: false }).addTo(layer);
    }
    for (const pin of pins ?? []) {
      const selected = selectedId === pin.id;
      const price = document.createElement('span');
      price.textContent = '⌂ ' + (pin.price ?? '');
      Object.assign(price.style, {
        display: 'block', padding: '4px 8px', whiteSpace: 'nowrap', textAlign: 'center', fontWeight: '800', fontSize: '12px',
        color: colors.surface, background: selected ? colors.ink : pin.taken ? colors.muted : colors.accent,
        border: '2px solid white', borderRadius: '999px', boxShadow: '0 4px 12px #17312b55',
      });
      const marker = (pin.price ? createMarker(position(pin), {
        title: pin.title, icon: divIcon({ html: price, className: '', iconSize: [68, 28], iconAnchor: [34, 28] }),
        zIndexOffset: selected ? 100 : 0,
      }) : circleMarker(position(pin), { fillColor: colors.accent, fillOpacity: 1, color: colors.surface,
        weight: selected ? 3 : 2, radius: selected ? 12 : 8, bubblingMouseEvents: false })).addTo(layer);
      const title = document.createElement('span');
      title.textContent = pin.taken ? pin.title + ' · Taken' : pin.title;
      marker.bindTooltip(title);
      marker.on('click', () => onSelect?.(pin.id));
    }
    return () => { layer.remove(); };
  }, [onSelect, pins, point, selectedId, userPosition]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !onPick) return;
    const pick = (event: LeafletMouseEvent) => {
      const { lat, lng } = event.latlng.wrap();
      onPick({ latitude: lat, longitude: lng });
    };
    instance.on('click', pick);
    return () => { instance.off('click', pick); };
  }, [onPick]);

  return <div ref={container} role="region" data-browse={pins ? 'true' : undefined} aria-label={pins ? 'Map of boarding houses' : 'Listing location map'}
    style={{ width: '100%', height, borderRadius: radius.panel, overflow: 'hidden', isolation: 'isolate',
      backgroundColor: colors.soft }} />;
}
