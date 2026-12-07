import { database, supabase } from '../../supabase';
import { matchesBudget, type Budget } from './budget';
import { demoListings } from './demo';
import { isFeatured } from './featured';
import { searchListings, type Listing, type ListingInput, type ListingRow } from './listing';
import { distanceBetween, inMapBounds, type Coordinates, type MapBounds } from './map-pins';
import { getProfile } from '../accounts-data';
import { canTrackUsage } from '../privacy-preferences';

const bucket = 'listing-photos';
export type EventKind = 'view' | 'contact' | 'map' | 'facebook';
type LookupScope = 'public' | 'mine' | 'admin';
export type ListingOrder = 'latest' | 'price_asc' | 'price_desc';
export type ListingQuery = {
  scope: 'public'; search?: string; budget?: Budget; order?: ListingOrder; origin?: Coordinates;
  collection?: 'featured' | 'recent';
  bounds?: MapBounds;
  blockedOwners?: string[];
}
  | { scope: 'mine'; ownerId: string }
  | { scope: 'managed'; ownerId: string; search: string; taken: boolean | null }
  | { scope: 'review' };
export type ListingPage = { items: Listing[]; hasMore: boolean };
export const listingPageSize = 10;

type ServerPage = { items: (ListingRow & { pendingEdit?: boolean })[]; has_more: boolean };

async function withPhotos(rows: ListingRow[], coverOnly: boolean): Promise<Listing[]> {
  const paths = [...new Set(rows.flatMap((row) => coverOnly ? row.photo_paths.slice(0, 1) : row.photo_paths))];
  const links = new Map<string, string>();
  if (paths.length) {
    const { data, error } = await database().storage.from(bucket).createSignedUrls(paths, 300);
    if (error) throw error;
    for (const entry of data ?? []) if (entry.path && entry.signedUrl) links.set(entry.path, entry.signedUrl);
  }
  return rows.map((row) => ({
    ...row,
    photoSources: Object.fromEntries(row.photo_paths.flatMap((path) => links.has(path) ? [[path, links.get(path)!]] : [])),
    photos: row.photo_paths.flatMap((path) => {
      const uri = links.get(path);
      return uri ? [{ uri }] : [];
    }),
  }));
}

export async function getListingPage(query: ListingQuery, offset: number): Promise<ListingPage> {
  if (!supabase && query.scope === 'public') return demoPage(query, offset);
  if (query.scope === 'mine') {
    if (!query.ownerId) return { items: [], hasMore: false };
    const { data, error, count } = await database().from('listings').select('*', { count: 'exact' })
      .eq('owner_id', query.ownerId).order('updated_at', { ascending: false }).order('id')
      .range(offset, offset + listingPageSize - 1);
    if (error) throw error;
    if (!data.length) return { items: [], hasMore: false };
    const [items, edits] = await Promise.all([
      withPhotos(data as ListingRow[], true),
      database().rpc('pending_edits_for_page', { p_ids: data.map(({ id }) => id) }),
    ]);
    if (edits.error) throw edits.error;
    const editedIds = new Set<string>(edits.data ?? []);
    return { items: items.map((item) => ({ ...item, pendingEdit: editedIds.has(item.id) })), hasMore: offset + items.length < (count ?? 0) };
  }

  const client = database();
  const { data, error } = await (query.scope === 'managed'
    ? client.rpc('admin_landlord_listings', {
      p_owner_id: query.ownerId, p_offset: offset, p_search: query.search, p_taken: query.taken,
    })
    : query.scope === 'review'
      ? client.rpc('review_listing_page', { p_offset: offset })
      : browseListings(client, query, offset));
  if (error) throw error;
  const page = data as ServerPage;
  return { items: await withPhotos(page.items, true), hasMore: page.has_more };
}

async function browseListings(client: ReturnType<typeof database>, query: Extract<ListingQuery, { scope: 'public' }>, offset: number) {
  const params = {
    p_offset: offset, p_search: query.search ?? '', p_order: query.order ?? 'latest',
    p_min_rent: query.budget?.min ?? null, p_max_rent: query.budget?.max ?? null,
    p_latitude: query.origin ? Number(query.origin.latitude.toFixed(3)) : null,
    p_longitude: query.origin ? Number(query.origin.longitude.toFixed(3)) : null,
    p_collection: query.collection ?? 'all', p_bounds: query.bounds ?? null,
  };
  if (query.blockedOwners?.length) {
    const result = await client.rpc('browse_listing_page', { ...params, p_blocked_owners: query.blockedOwners });
    if (result.error?.code !== 'PGRST202') return result;
    // shortcut: hide blocked landlords after paging on the older schema, remove after the hosted migration.
  }
  return client.rpc('browse_listing_page', params);
}

function demoPage({ search, budget, order, origin, collection, bounds, blockedOwners }: Extract<ListingQuery, { scope: 'public' }>, offset: number): ListingPage {
  const now = Date.now();
  const recentStart = now - 7 * 24 * 60 * 60 * 1000;
  const matches = searchListings(demoListings, search ?? '').filter((listing) => {
    if (listing.owner_id && blockedOwners?.includes(listing.owner_id)) return false;
    if (!matchesBudget(listing.monthly_rent, budget ?? {}) || (bounds && !inMapBounds(listing, bounds))) return false;
    if (collection === 'featured') return isFeatured(listing, now);
    if (collection === 'recent') {
      const published = Date.parse(listing.published_at ?? '');
      return published >= recentStart && published <= now;
    }
    return true;
  });
  if (collection === 'featured') matches.sort((a, b) => b.featured_at!.localeCompare(a.featured_at!));
  if (origin) matches.sort((a, b) => distanceBetween(origin, a) - distanceBetween(origin, b));
  else if (order === 'price_asc' || order === 'price_desc') matches.sort((a, b) => {
    if (a.monthly_rent === null) return b.monthly_rent === null ? 0 : 1;
    if (b.monthly_rent === null) return -1;
    return (a.monthly_rent - b.monthly_rent) * (order === 'price_asc' ? 1 : -1);
  });
  return { items: matches.slice(offset, offset + listingPageSize), hasMore: matches.length > offset + listingPageSize };
}

async function findListingRow(id: string, scope: LookupScope, ownerId?: string): Promise<ListingRow | null> {
  if (scope === 'mine' && !ownerId) return null;
  let filter = database().from(scope === 'public' ? 'published_listings' : 'listings').select('*').eq('id', id);
  if (scope === 'mine') filter = filter.eq('owner_id', ownerId!);
  const { data, error } = await filter.maybeSingle();
  if (error) throw error;
  return data as ListingRow | null;
}

export async function getListing(id: string, scope: LookupScope, ownerId?: string) {
  if (!supabase && scope === 'public') return demoListings.find((listing) => listing.id === id) ?? null;
  const data = await findListingRow(id, scope, ownerId);
  if (!data) return null;
  const [[listing], profile] = await Promise.all([withPhotos([data], false), getProfile(data.owner_id)]);
  return { ...listing, profile };
}

export async function getListingCover(id: string, ownerId: string) {
  const row = await findListingRow(id, 'mine', ownerId);
  if (!row) return null;
  const [listing] = await withPhotos([row], true);
  return listing;
}
export async function getListingEdit(id: string) {
  const { data, error } = await database().rpc('listing_edit_state', { listing_id: id });
  if (error) throw error;
  const proposal = data.proposal ? (await withPhotos([data.proposal as ListingRow], false))[0] : null;
  return { proposal, feedback: data.feedback as string | null };
}

export async function submitListingRevision(id: string, input: ListingInput, paths: string[]) {
  const { error } = await database().rpc('submit_listing_revision', { listing_id: id, changes: { ...input, photo_paths: paths } });
  if (error) throw error;
}

export async function setListingHidden(id: string, hidden: boolean) {
  const { error } = await database().rpc('set_listing_hidden', { listing_id: id, hidden });
  if (error) throw error;
}

export async function setListingFeatured(id: string, durationDays: number | null) {
  const { error } = await database().rpc('set_listing_featured', {
    p_id: id, p_featured: durationDays !== null, p_duration_days: durationDays,
  });
  if (error) throw error;
}
export async function saveListing(id: string, input: ListingInput, paths: string[], existing: boolean) {
  const table = database().from('listings');
  const data = { ...input, photo_paths: paths };
  const query = existing ? table.update(data).eq('id', id) : table.insert({ ...data, id });
  const { error } = await query.select('id').single();
  if (error) throw error;
}

export async function setListingTaken(id: string, taken: boolean) {
  const { error } = await database().rpc('set_listing_taken', { p_id: id, p_taken: taken });
  if (error) throw error;
}
export async function uploadPhoto(path: string, bytes: ArrayBuffer, mimeType: string) {
  const { error } = await database().storage.from(bucket).upload(path, bytes, { contentType: mimeType });
  if (error) throw error;
}

export async function removePhotos(paths: string[]) {
  if (paths.length) await database().storage.from(bucket).remove(paths);
}

export async function acceptListingRules() {
  const { error } = await database().rpc('accept_listing_rules');
  if (error) throw error;
}

export async function submitListing(id: string) {
  const { error } = await database().rpc('submit_listing', { listing_id: id });
  if (error) throw error;
}

export async function recordListingEvent(id: string, kind: EventKind) {
  if (!canTrackUsage()) return;
  // Analytics must never block opening a listing or its external actions.
  try {
    await supabase?.rpc('record_listing_event', { listing_id: id, event_kind: kind });
  } catch {
    // The listing remains usable when tracking is unavailable.
  }
}

export async function reviewListing(id: string, approve: boolean, note: string, version: string) {
  const { error } = await database().rpc('review_submission', { listing_id: id, approve, note, expected_version: version });
  if (error) throw error;
}

export type Activity = {
  events: Partial<Record<EventKind, number>>;
  weekly: { day: string; label: string; views: number }[];
  top_areas: { area: string; views: number }[];
  top_listings: { id: string; title: string; views: number }[];
};

export type Overview = Activity & {
  statuses: Partial<Record<Listing['status'] | 'hidden', number>>;
  users: { total: number; landlords: number; active: number };
  awaiting: number;
  recent: { id: number; title: string; decision: 'approved' | 'rejected'; occurred_at: string }[];
};

export async function getLandlordInsights(): Promise<Activity> {
  const { data, error } = await database().rpc('landlord_insights');
  if (error) throw error;
  return data as Activity;
}

export async function getOverview(): Promise<Overview> {
  const { data, error } = await database().rpc('admin_overview');
  if (error) throw error;
  return data as Overview;
}
