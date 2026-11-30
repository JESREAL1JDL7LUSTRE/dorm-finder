import { defaultFeatureDays, featureEnd } from './featured';
import type { Listing } from './listing';

const previewDate = new Date().toISOString();

export const demoListings: Listing[] = [
  {
    id: 'sunlit-room', title: 'Sunlit Room near UP', address: 'Diliman, Quezon City',
    description: 'A private room with morning light and space to study. The house is a short walk from the campus and jeepney stops.',
    latitude: 14.6549, longitude: 121.0684, monthly_rent: 6500,
    photos: [require('../../../assets/sunlit.jpg'), require('../../../assets/garden.jpg')],
  },
  {
    id: 'garden-studio', title: 'The Garden Studio', address: 'Teachers Village, Quezon City',
    description: 'A quiet studio with a private bathroom, a work table, and a garden-facing window.',
    latitude: 14.6453, longitude: 121.0555, monthly_rent: 8900,
    photos: [require('../../../assets/garden.jpg'), require('../../../assets/acacia-portrait.jpg')],
  },
  {
    id: 'corner-house', title: 'Corner House Boarding', address: 'Katipunan, Quezon City',
    description: 'A furnished room near Katipunan Avenue with a shared kitchen and space for books and luggage.',
    latitude: 14.6383, longitude: 121.0746, monthly_rent: 5200,
    photos: [require('../../../assets/corner.jpg'), require('../../../assets/acacia-portrait.jpg')],
  },
].map((listing, index) => ({
  ...listing, status: 'approved', review_note: '', photo_paths: [], updated_at: '2026-11-29T00:00:00Z',
  contact_name: '', phone: '', email: '', facebook_url: '',
  published_at: previewDate, featured_at: index < 2 ? previewDate : null,
  featured_until: index < 2 ? featureEnd(Date.parse(previewDate), defaultFeatureDays) : null,
}));
