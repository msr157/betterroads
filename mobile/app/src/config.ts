/**
 * API origin. Production default; override in dev via EXPO_PUBLIC_API_URL
 * (e.g. EXPO_PUBLIC_API_URL=http://192.168.1.5:3000 npx expo start).
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://betterroads.org';

export const TRAVELDATA_ENDPOINT = `${API_URL}/api/user/mobile/traveldata`;
export const COLLECTION_ENDPOINT = `${API_URL}/api/user/mobile/collection`;

export const APP_VERSION = '1.6.2';

export const RELEASE_CHANNEL = process.env.EXPO_PUBLIC_RELEASE_CHANNEL === 'test' ? 'test' : 'stable';
// Google Sign-In is now enabled on all channels (stable + test).
export const GOOGLE_AUTH_ENABLED = true;

const envWeb = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
export const GOOGLE_WEB_CLIENT_ID =
  envWeb && envWeb.length > 0
    ? envWeb
    : '442862883976-469oq99ltigrf6u9kk886pn0mn41715o.apps.googleusercontent.com';

const envAndroid = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim();
export const GOOGLE_ANDROID_CLIENT_ID =
  envAndroid && envAndroid.length > 0
    ? envAndroid
    : '442862883976-dgnrl99otk3nseq195u0jq4kgmrja4a7.apps.googleusercontent.com';

export const FIREBASE_API_KEY =
  process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim() ||
  'AIzaSyDEoDFmdfWO_LNg98M2fcHZ-6irxw7umEQ';

export const FIREBASE_PROJECT_ID =
  process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
  'gen-lang-client-0668402722';

