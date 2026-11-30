import type { ListingStatus } from '@dorm/ui';
import type { ImageSourcePropType } from 'react-native';
import type { PublicProfile } from '../accounts-data';

export type ListingInput = {
  title: string; description: string; address: string;
  latitude: number; longitude: number; monthly_rent: number | null;
  contact_name: string; phone: string; email: string; facebook_url: string;
};

export type ListingRow = ListingInput & {
  id: string; owner_id: string; photo_paths: string[];
  status: ListingStatus; review_note: string; updated_at: string;
  published_at?: string | null; featured_at?: string | null; featured_until?: string | null; is_taken?: boolean;
};

export type Listing = Omit<ListingRow, 'owner_id'> & {
  owner_id?: string; hidden_at?: string | null; pendingEdit?: boolean; profile?: PublicProfile | null;
  photos: ImageSourcePropType[]; photoSources?: Record<string, string>;
};
export type Draft = Omit<ListingInput, 'latitude' | 'longitude' | 'monthly_rent'> & {
  latitude: string; longitude: string; monthly_rent: string;
};

export const emptyDraft: Draft = {
  title: '', description: '', address: '', latitude: '', longitude: '', monthly_rent: '',
  contact_name: '', phone: '', email: '', facebook_url: '',
};

export function toDraft(listing: Listing): Draft {
  return {
    title: listing.title, description: listing.description, address: listing.address,
    latitude: String(listing.latitude), longitude: String(listing.longitude),
    monthly_rent: listing.monthly_rent === null ? '' : String(listing.monthly_rent),
    contact_name: listing.contact_name, phone: listing.phone, email: listing.email, facebook_url: listing.facebook_url,
  };
}

export function facebookLink(input: string): string | null {
  const value = input.trim();
  if (!value || value.length > 500 || /\s|\\/.test(value)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
    if (!['facebook.com', 'www.facebook.com', 'm.facebook.com'].includes(url.hostname) ||
      url.username || url.password || url.port || url.pathname === '/' || url.pathname.startsWith('//')) return null;
    if (['/l.php', '/flx/warn'].some((path) => url.pathname.toLowerCase() === path)) return null;
    url.protocol = 'https:';
    url.hostname = 'www.facebook.com';
    return url.href.length <= 500 ? url.href : null;
  } catch {
    return null;
  }
}

export function parseCoordinates(latitude: string, longitude: string) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
  if (!decimal.test(latitude.trim()) || !decimal.test(longitude.trim()) ||
    !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { latitude: lat, longitude: lng };
}

export function parseDraft(draft: Draft): ListingInput {
  const title = draft.title.trim();
  const address = draft.address.trim();
  const coordinates = parseCoordinates(draft.latitude, draft.longitude);
  const rent = draft.monthly_rent.trim();
  const phone = draft.phone.trim();
  const email = draft.email.trim();
  const facebook = facebookLink(draft.facebook_url);
  if (title.length < 3 || address.length < 3) throw new Error('Enter a listing name and full address.');
  if (!coordinates) throw new Error('Drop a pin or enter valid latitude and longitude.');
  if (rent && (!/^\d+$/.test(rent) || Number(rent) < 1 || Number(rent) > 10000000)) throw new Error('Enter a whole monthly rent from ₱1 to ₱10,000,000.');
  if (phone && !/^\+?[0-9 ()-]{7,28}$/.test(phone)) throw new Error('Enter a valid contact number.');
  if (email && !/^[^\s?&@]+@[^\s?&@]+\.[^\s?&@]+$/.test(email)) throw new Error('Enter a valid contact email.');
  if (draft.facebook_url.trim() && !facebook) throw new Error('Enter a link to a Facebook page or profile.');
  return {
    title, address, ...coordinates, description: draft.description.trim(), monthly_rent: rent ? Number(rent) : null,
    contact_name: draft.contact_name.trim(), phone, email, facebook_url: facebook ?? '',
  };
}

export function priceLabel(rent: number | null) {
  return rent === null ? undefined : '₱' + rent.toLocaleString('en-PH') + ' / month';
}

export function mapLink(latitude: number, longitude: number) {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(latitude + ',' + longitude);
}

export function searchListings(listings: Listing[], query: string) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return listings.filter(({ title, address }) => {
    const text = (title + ' ' + address).toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}
