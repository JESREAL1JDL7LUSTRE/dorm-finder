export type Coordinates = { latitude: number; longitude: number };
export type MapBounds = { south: number; north: number; west: number; east: number };
export type ListingPin = Coordinates & { id: string; title: string; price?: string; taken?: boolean };

export type LocationMapProps = {
  point?: Coordinates;
  pins?: readonly ListingPin[];
  selectedId?: string;
  onSelect?: (id: string) => void;
  onPick?: (point: Coordinates) => void;
  onBoundsChange?: (bounds: MapBounds) => void;
  height?: number;
  centerOn?: Coordinates & { nearby?: boolean };
  userPosition?: Coordinates;
  zoomRequest?: { delta: 1 | -1 };
  attributionTop?: number;
};

export const defaultCenter: Coordinates = { latitude: 14.651, longitude: 121.060 };
export const philippinesCenter: Coordinates = { latitude: 12.3, longitude: 122.3 };

function wrapLongitude(value: number) {
  if (value >= -180 && value <= 180) return value;
  return ((value + 180) % 360 + 360) % 360 - 180;
}

export function mapBounds(south: number, north: number, west: number, east: number): MapBounds {
  const completeWorld = east - west >= 360;
  return {
    south: Math.max(-90, Math.floor(south * 10000) / 10000),
    north: Math.min(90, Math.ceil(north * 10000) / 10000),
    west: completeWorld ? -180 : wrapLongitude(Math.floor(west * 10000) / 10000),
    east: completeWorld ? 180 : wrapLongitude(Math.ceil(east * 10000) / 10000),
  };
}

export function inMapBounds({ latitude, longitude }: Coordinates, { south, north, west, east }: MapBounds) {
  return latitude >= south && latitude <= north &&
    (west <= east ? longitude >= west && longitude <= east : longitude >= west || longitude <= east);
}

const radians = (degrees: number) => degrees * Math.PI / 180;

export function distanceBetween(a: Coordinates, b: Coordinates) {
  const term = Math.sin(radians(b.latitude - a.latitude) / 2) ** 2 + Math.cos(radians(a.latitude)) *
    Math.cos(radians(b.latitude)) * Math.sin(radians(b.longitude - a.longitude) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, term)));
}
