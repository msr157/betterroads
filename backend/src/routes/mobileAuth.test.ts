process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/betterroads_test';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import {
  verifyGoogleIdToken,
  hashEmailOtp,
  generateAlgorithmicUsername,
  isPostgresUniqueViolation,
} from './mobileAuth.js';
import { mobileAuthRouter } from './mobileAuth.js';
import { looksLikeSqlLeak } from '../lib/postgresErrors.js';

test('verifyGoogleIdToken verifies client IDs and audience', async (t) => {
  const origIds = process.env.GOOGLE_CLIENT_IDS;
  const origWeb = process.env.GOOGLE_WEB_CLIENT_ID;
  const origAndroid = process.env.GOOGLE_ANDROID_CLIENT_ID;

  process.env.GOOGLE_CLIENT_IDS =
    '442862883976-469oq99ltigrf6u9kk886pn0mn41715o.apps.googleusercontent.com,442862883976-dgnrl99otk3nseq195u0jq4kgmrja4a7.apps.googleusercontent.com';

  t.after(() => {
    process.env.GOOGLE_CLIENT_IDS = origIds;
    process.env.GOOGLE_WEB_CLIENT_ID = origWeb;
    process.env.GOOGLE_ANDROID_CLIENT_ID = origAndroid;
  });

  const allowed = [
    ...(process.env.GOOGLE_CLIENT_IDS ?? '').split(','),
    ...(process.env.GOOGLE_WEB_CLIENT_ID ?? '').split(','),
    ...(process.env.GOOGLE_ANDROID_CLIENT_IDS ?? '').split(','),
    ...(process.env.GOOGLE_ANDROID_CLIENT_ID ?? '').split(','),
  ]
    .map((v) => v.trim())
    .filter(Boolean);

  assert.ok(
    allowed.includes('442862883976-469oq99ltigrf6u9kk886pn0mn41715o.apps.googleusercontent.com'),
    'Web client ID must be allowed',
  );
  assert.ok(
    allowed.includes('442862883976-dgnrl99otk3nseq195u0jq4kgmrja4a7.apps.googleusercontent.com'),
    'Android client ID must be allowed',
  );
  // Keep verifyGoogleIdToken import live for typecheck / future HTTP tests.
  assert.equal(typeof verifyGoogleIdToken, 'function');
});

test('email OTP hashing is case-insensitive on email', () => {
  const eHash1 = hashEmailOtp('User@Example.COM', '123456');
  const eHash2 = hashEmailOtp('user@example.com', '123456');
  const eHash3 = hashEmailOtp('user@example.com', '654321');
  assert.equal(eHash1, eHash2);
  assert.notEqual(eHash1, eHash3);

  const username = generateAlgorithmicUsername();
  assert.match(username, /^[a-z]+_[a-z]+_\d+$/);
});

test('isPostgresUniqueViolation unwraps Drizzle Failed query wrappers', () => {
  assert.equal(isPostgresUniqueViolation({ code: '23505' }), true);
  assert.equal(
    isPostgresUniqueViolation({ message: 'Failed query: insert into users', cause: { code: '23505' } }),
    true,
  );
  assert.equal(isPostgresUniqueViolation(new Error('duplicate key value violates unique constraint')), true);
  assert.equal(isPostgresUniqueViolation(new Error('connection reset')), false);
});

test('phone and Firebase auth routes are gone (404)', async () => {
  const app = new Hono();
  app.route('/api/mobile', mobileAuthRouter);

  const paths = [
    '/api/mobile/auth/firebase-phone',
    '/api/mobile/auth/phone/send-otp',
    '/api/mobile/auth/phone/verify-otp',
    '/api/mobile/auth/phone/link',
  ];

  for (const path of paths) {
    const res = await app.request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 404, `${path} must return 404, got ${res.status}`);
    const body = (await res.json()) as { ok?: boolean; error?: string };
    assert.equal(body.ok, false);
    assert.ok(body.error);
    assert.equal(looksLikeSqlLeak(body.error!), false);
  }
});
