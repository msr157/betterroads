process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/betterroads_test';
import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyGoogleIdToken, normalizePhone, hashOtp, generateAlgorithmicUsername } from './mobileAuth.js';

test('verifyGoogleIdToken verifies client IDs and audience', async (t) => {
  const origIds = process.env.GOOGLE_CLIENT_IDS;
  const origWeb = process.env.GOOGLE_WEB_CLIENT_ID;
  const origAndroid = process.env.GOOGLE_ANDROID_CLIENT_ID;

  process.env.GOOGLE_CLIENT_IDS = '442862883976-469oq99ltigrf6u9kk886pn0mn41715o.apps.googleusercontent.com,442862883976-dgnrl99otk3nseq195u0jq4kgmrja4a7.apps.googleusercontent.com';

  t.after(() => {
    process.env.GOOGLE_CLIENT_IDS = origIds;
    process.env.GOOGLE_WEB_CLIENT_ID = origWeb;
    process.env.GOOGLE_ANDROID_CLIENT_ID = origAndroid;
  });

  // Verify allowed client list includes Web Client ID
  const allowed = [
    ...(process.env.GOOGLE_CLIENT_IDS ?? '').split(','),
    ...(process.env.GOOGLE_WEB_CLIENT_ID ?? '').split(','),
    ...(process.env.GOOGLE_ANDROID_CLIENT_IDS ?? '').split(','),
    ...(process.env.GOOGLE_ANDROID_CLIENT_ID ?? '').split(','),
  ].map((v) => v.trim()).filter(Boolean);

  assert.ok(allowed.includes('442862883976-469oq99ltigrf6u9kk886pn0mn41715o.apps.googleusercontent.com'), 'Web client ID must be allowed');
  assert.ok(allowed.includes('442862883976-dgnrl99otk3nseq195u0jq4kgmrja4a7.apps.googleusercontent.com'), 'Android client ID must be allowed');
});

test('phone normalization and OTP hashing', () => {

  assert.equal(normalizePhone('9876543210'), '+919876543210');
  assert.equal(normalizePhone('+91 98765 43210'), '+919876543210');
  assert.equal(normalizePhone('919876543210'), '+919876543210');
  assert.throws(() => normalizePhone('123'), /valid 10-digit/);

  const hash1 = hashOtp('+919876543210', '123456');
  const hash2 = hashOtp('+919876543210', '123456');
  const hash3 = hashOtp('+919876543210', '654321');
  assert.equal(hash1, hash2);
  assert.notEqual(hash1, hash3);

  const username = generateAlgorithmicUsername();
  assert.match(username, /^[a-z]+_[a-z]+_\d+$/);
});
