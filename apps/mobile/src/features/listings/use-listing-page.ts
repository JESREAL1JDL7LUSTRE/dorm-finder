import { useMemo } from 'react';
import { usePagedResource } from '../../use-paged-resource';
import { usePrivacyPreferences } from '../privacy-preferences';
import { getListingPage, listingPageSize, type ListingQuery } from './data';

export function useListingPage(query: ListingQuery, enabled = true) {
  const { blockedOwners, ready } = usePrivacyPreferences();
  const filters = useMemo(() => query.scope === 'public' ? { ...query, blockedOwners } : query, [query, blockedOwners]);
  const page = usePagedResource(filters, getListingPage, listingPageSize, enabled && (query.scope !== 'public' || ready));
  if (query.scope !== 'public' || !blockedOwners.length || !page.data) return page;
  const items = page.data.items.filter((item) => !item.owner_id || !blockedOwners.includes(item.owner_id));
  return { ...page, data: { ...page.data, items } };
}
