import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const UUID_KEY = 'betterroads.device_uuid';
const SECRET_KEY = 'betterroads.install_secret';

let cachedUuid: string | null = null;
let cachedSecret: string | null = null;

async function setSecure(key: string, value: string): Promise<void> {
  if (Platform.OS !== 'web') {
    try {
      await SecureStore.setItemAsync(key, value);
      return;
    } catch {}
  }
  await AsyncStorage.setItem(key, value);
}

async function getSecure(key: string): Promise<string | null> {
  if (Platform.OS !== 'web') {
    try {
      const val = await SecureStore.getItemAsync(key);
      if (val) return val;
    } catch {}
  }
  return AsyncStorage.getItem(key);
}

/**
 * Install-time device UUID — identifies an installation.
 * Minted once on first launch and persisted; a reinstall mints a new one.
 */
export async function getDeviceUuid(): Promise<string> {
  if (cachedUuid) return cachedUuid;
  const existing = await AsyncStorage.getItem(UUID_KEY);
  if (existing) {
    cachedUuid = existing;
    return existing;
  }
  const minted = Crypto.randomUUID();
  await AsyncStorage.setItem(UUID_KEY, minted);
  cachedUuid = minted;
  return minted;
}

/**
 * Second install credential (not the UUID). Sent on guest auth so UUID alone
 * cannot resume another user's device-bound account after reinstall cloning.
 */
export async function getInstallSecret(): Promise<string> {
  if (cachedSecret) return cachedSecret;
  const existing = await getSecure(SECRET_KEY);
  if (existing && existing.length >= 32) {
    cachedSecret = existing;
    return existing;
  }
  const minted = Crypto.randomUUID().replaceAll('-', '') + Crypto.randomUUID().replaceAll('-', '');
  await setSecure(SECRET_KEY, minted);
  cachedSecret = minted;
  return minted;
}
