import { usePagedResource } from '../../use-paged-resource';
import { getListingPage, listingPageSize, type ListingQuery } from './data';

export function useListingPage(query: ListingQuery, enabled = true) {
  return usePagedResource(query, getListingPage, listingPageSize, enabled);
}
