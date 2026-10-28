/**
 * Google ID token verification via JWKS (offline-capable after first fetch).
 * Falls back to tokeninfo only when JOSE/JWKS fails and GOOGLE_TOKENINFO_FALLBACK=true.
 */
import { createRemoteJWKSet, jwtVerify } from 'jose';

export type GoogleClaims = {
  sub: string;
  email: string;
  name?: string;
  aud: string;
  azp?: string;
  iss: string;
  exp: string | number;
  email_verified: string | boolean;
};

const GOOGLE_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

function allowedAudiences(): string[] {
  return [
    ...(process.env.GOOGLE_CLIENT_IDS ?? '').split(','),
    ...(process.env.GOOGLE_WEB_CLIENT_ID ?? '').split(','),
    ...(process.env.GOOGLE_ANDROID_CLIENT_IDS ?? '').split(','),
    ...(process.env.GOOGLE_ANDROID_CLIENT_ID ?? '').split(','),
  ]
    .map((v) => v.trim())
    .filter(Boolean);
}

function assertClaims(claims: GoogleClaims): GoogleClaims {
  const allowed = allowedAudiences();
  if (allowed.length === 0) throw new Error('Google OAuth is not configured.');

  const aud = String(claims.aud);
  const azp = claims.azp ? String(claims.azp) : undefined;
  const audMatches = allowed.includes(aud) || (azp != null && allowed.includes(azp));
  if (!audMatches) throw new Error('Invalid Google ID token audience.');

  if (!GOOGLE_ISSUERS.has(String(claims.iss))) {
    throw new Error('Invalid Google ID token issuer.');
  }

  const isEmailVerified = claims.email_verified === 'true' || claims.email_verified === true;
  if (!isEmailVerified) throw new Error('Google email is not verified.');

  const expMs = Number(claims.exp) * 1000;
  if (!Number.isFinite(expMs) || expMs <= Date.now()) {
    throw new Error('Google ID token has expired.');
  }

  if (!claims.sub || !claims.email) throw new Error('Google token is missing identity claims.');
  return {
    ...claims,
    email: String(claims.email).trim().toLowerCase(),
    aud,
    iss: String(claims.iss),
    exp: String(claims.exp),
  };
}

async function verifyViaTokeninfo(idToken: string): Promise<GoogleClaims> {
  const response = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
  );
  if (!response.ok) throw new Error('Google rejected the ID token.');
  return assertClaims((await response.json()) as GoogleClaims);
}

export async function verifyGoogleIdTokenJwks(idToken: string): Promise<GoogleClaims> {
  const allowed = allowedAudiences();
  if (allowed.length === 0) throw new Error('Google OAuth is not configured.');

  try {
    // Audience (including azp) is validated in assertClaims — Google Android
    // tokens often put the web client in aud and the Android client in azp.
    const { payload } = await jwtVerify(idToken, JWKS, {
      issuer: [...GOOGLE_ISSUERS],
    });
    return assertClaims(payload as unknown as GoogleClaims);
  } catch (error) {
    if (process.env.GOOGLE_TOKENINFO_FALLBACK === 'true') {
      return verifyViaTokeninfo(idToken);
    }
    throw error instanceof Error ? error : new Error('Google ID token verification failed.');
  }
}
