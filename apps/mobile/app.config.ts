import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Silong',
  slug: 'silong-dorm-finder',
  scheme: 'silong',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  ios: { bundleIdentifier: 'app.silong.finder' },
  android: { package: 'app.silong.finder' },
  plugins: [
    'expo-router',
    ['expo-location', { locationWhenInUsePermission: 'Allow Silong to find boarding houses near you.' }],
    ['expo-image-picker', { photosPermission: 'Allow Silong to attach photos to your listing.', microphonePermission: false, cameraPermission: false }],
    ...(process.env.GOOGLE_MAPS_ANDROID_API_KEY
      ? [['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY }] as [string, object]]
      : []),
  ],
};
export default config;
