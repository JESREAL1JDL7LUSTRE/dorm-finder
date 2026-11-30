import type { Listing } from './listing';

export const defaultFeatureDays = 7;
export const maxFeatureDays = 365;

const dayMilliseconds = 24 * 60 * 60 * 1000;

export type FeaturedPeriod = Pick<Listing, 'featured_until'>;

export function featureEnd(now: number, days: number) {
  return new Date(now + days * dayMilliseconds).toISOString();
}

export function featureDeadline(listing: FeaturedPeriod) {
  return Date.parse(listing.featured_until ?? '');
}

export function isFeatured(listing: FeaturedPeriod, now: number) {
  return featureDeadline(listing) > now;
}

export function remainingFeatureDays(listing: FeaturedPeriod, now: number) {
  return Math.min(maxFeatureDays, Math.max(1, Math.ceil((featureDeadline(listing) - now) / dayMilliseconds)));
}
