export function mapStartMode(preference: string | null, locationGranted: boolean) {
  if (preference === 'browse') return 'browse';
  if (locationGranted) return 'nearby';
  return preference ? 'browse' : 'choice';
}
