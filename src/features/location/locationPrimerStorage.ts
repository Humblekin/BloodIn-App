import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

function keyFor(userId: string) {
  return `bloodin.location-primer-seen.v1.${userId}`;
}

export async function hasSeenLocationPrimer(userId: string): Promise<boolean> {
  if (!userId) return false;

  if (Platform.OS === 'web') {
    return typeof window !== 'undefined' && window.localStorage.getItem(keyFor(userId)) === '1';
  }

  return (await SecureStore.getItemAsync(keyFor(userId))) === '1';
}

export async function markLocationPrimerSeen(userId: string): Promise<void> {
  if (!userId) return;

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.setItem(keyFor(userId), '1');
    return;
  }

  await SecureStore.setItemAsync(keyFor(userId), '1');
}
