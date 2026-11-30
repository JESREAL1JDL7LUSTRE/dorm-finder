import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import type { Coordinates } from './map-pins';
import { mapStartMode } from './map-start';

const preferenceKey = 'silong.map-location-prompt';
const unavailable = 'Couldn’t get your location. You can still browse the map.';

async function readCoordinates(): Promise<Coordinates | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const location = await Promise.race([
      Location.getLastKnownPositionAsync({ maxAge: 120_000, requiredAccuracy: 1_000 })
        .catch(() => null)
        .then((cached) => cached ?? Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), 8_000); }),
    ]);
    return location ? { latitude: location.coords.latitude, longitude: location.coords.longitude } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function useMapLocation() {
  const [phase, setPhase] = useState<'checking' | 'choice' | 'ready'>('checking');
  const [position, setPosition] = useState<Coordinates>();
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState('');
  const mounted = useRef(false);
  const manualRequest = useRef(false);

  useEffect(() => {
    mounted.current = true;
    let current = true;
    void Promise.all([
      AsyncStorage.getItem(preferenceKey).catch(() => null),
      Location.getForegroundPermissionsAsync().catch(() => null),
    ]).then(async ([preference, permission]) => {
      if (!current) return;
      const start = mapStartMode(preference, permission?.granted === true);
      if (start !== 'nearby') {
        setPhase(start === 'choice' ? 'choice' : 'ready');
        return;
      }
      setLocating(true);
      const coordinates = await readCoordinates();
      if (!current) return;
      if (coordinates) setPosition(coordinates);
      else setMessage(unavailable);
      setLocating(false);
      setPhase('ready');
    });
    return () => { current = false; mounted.current = false; };
  }, []);

  function browse() {
    setPhase('ready');
    void AsyncStorage.setItem(preferenceKey, 'browse').catch(() => {});
  }

  async function locate() {
    if (phase === 'checking' || manualRequest.current) return;
    manualRequest.current = true;
    setLocating(true);
    setMessage('');
    void AsyncStorage.setItem(preferenceKey, 'nearby').catch(() => {});
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!mounted.current) return;
      if (!permission.granted) {
        setPosition(undefined);
        setMessage('Allow location access to see places near you.');
        return;
      }
      const coordinates = await readCoordinates();
      if (!mounted.current) return;
      if (coordinates) setPosition(coordinates);
      else setMessage(unavailable);
    } catch {
      if (mounted.current) setMessage(unavailable);
    } finally {
      manualRequest.current = false;
      if (mounted.current) {
        setLocating(false);
        setPhase('ready');
      }
    }
  }

  return { ready: phase === 'ready', showPrompt: phase === 'choice' && !locating, position, locating, message, browse, locate };
}
