import * as Location from 'expo-location';
import { Linking } from 'react-native';

export interface LocationData {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
}

export async function getCurrentLocation(): Promise<LocationData | null> {
  try {
    const { status, canAskAgain } = await Location.getForegroundPermissionsAsync();

    if (status !== 'granted') {
      if (canAskAgain) {
        const result = await Location.requestForegroundPermissionsAsync();
        if (result.status !== 'granted') {
          return null;
        }
      } else {
        return null;
      }
    }

    const loc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    return {
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      accuracy: loc.coords.accuracy,
      timestamp: loc.timestamp,
    };
  } catch (e) {
    console.warn('Location error:', e);
    return null;
  }
}

export function openLocationSettings() {
  Linking.openSettings();
}
