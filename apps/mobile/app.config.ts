import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'DormDito',
  slug: 'dorm-finder',
  owner: 'dorm-project',
  scheme: 'silong',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  icon: './assets/dormdito-icon.png',
  ios: { bundleIdentifier: 'app.silong.finder' },
  android: {
    package: 'app.dormdito.finder',
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
    permissions: ['android.permission.POST_NOTIFICATIONS'],
    versionCode: 4,
    adaptiveIcon: {
      foregroundImage: './assets/dormdito-adaptive-foreground.png',
      backgroundColor: '#FFFFFF',
    },
  },
  extra: { eas: { projectId: '4caff875-c63c-40c3-9aa1-eeabd85c53e7' } },
  plugins: [
    '@react-native-firebase/app',
    'expo-router',
    'expo-font',
    ['expo-build-properties', {
      android: {
        // WorkManager and Room create these classes through reflection.
        extraProguardRules: [
          '-keep class * extends androidx.room.RoomDatabase { <init>(); }',
          '-keep class * extends androidx.work.InputMerger { <init>(); }',
        ].join('\n'),
      },
    }],
    ['expo-location', { locationWhenInUsePermission: 'Allow DormDito to find boarding houses near you.' }],
    ['expo-image-picker', { photosPermission: 'Allow DormDito to attach photos to your listing.', microphonePermission: false, cameraPermission: false }],
    ...(process.env.GOOGLE_MAPS_ANDROID_API_KEY
      ? [['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY }] as [string, object]]
      : []),
  ],
};
export default config;
