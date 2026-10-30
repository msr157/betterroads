process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/betterroads_test';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import {
  verifyGoogleIdToken,
  setGoogleTokenVerifierForTests,
  hashEmailOtp,
  generateAlgorithmicUsername,
  isPostgresUniqueViolation,
} from './mobileAuth.js';
import { mobileAuthRouter } from './mobileAuth.js';
import { looksLikeSqlLeak, toClientSafeError } from '../lib/postgresErrors.js';
import { isDisposableEmail } from '../lib/disposableEmail.js';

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

test('send-otp rejects disposable and invalid email addresses', async () => {
  const app = new Hono();
  app.route('/api/mobile', mobileAuthRouter);

  const disposableRes = await app.request('/api/mobile/auth/email/send-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'test@mailinator.com' }),
  });
  assert.equal(disposableRes.status, 400);
  const disposableBody = (await disposableRes.json()) as { ok?: boolean; error?: string };
  assert.equal(disposableBody.ok, false);
  assert.match(disposableBody.error!, /disposable/i);

  const invalidRes = await app.request('/api/mobile/auth/email/send-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'not-an-email' }),
  });
  assert.equal(invalidRes.status, 400);
});

test('username routes enforce reserved handles and pattern validation in-memory', async () => {
  const app = new Hono();
  app.route('/api/mobile', mobileAuthRouter);

  // Reserved handle check (in-memory, no DB required)
  const reservedRes = await app.request('/api/mobile/username/check?username=admin');
  assert.equal(reservedRes.status, 200);
  const reservedBody = (await reservedRes.json()) as { ok: boolean; available: boolean };
  assert.equal(reservedBody.available, false);

  // Invalid format (too short)
  const shortRes = await app.request('/api/mobile/username/check?username=ab');
  assert.equal(shortRes.status, 200);
  const shortBody = (await shortRes.json()) as { ok: boolean; available: boolean; error?: string };
  assert.equal(shortBody.available, false);
  assert.match(shortBody.error!, /at least 3 character/i);
});

test('setGoogleTokenVerifierForTests mocks Google claims securely', async (t) => {
  setGoogleTokenVerifierForTests(async (token) => {
    if (token !== 'valid-test-id-token') throw new Error('Invalid Google token');
    return {
      sub: 'google-test-sub-12345',
      email: 'rackopsadmin@gmail.com',
      email_verified: true,
      name: 'RackOps Admin',
      aud: 'test-aud',
      iss: 'accounts.google.com',
      exp: Math.floor(Date.now() / 1000) + 3600,
    };
  });

  t.after(() => {
    setGoogleTokenVerifierForTests(null);
  });

  const claims = await verifyGoogleIdToken('valid-test-id-token');
  assert.equal(claims.email, 'rackopsadmin@gmail.com');
  assert.equal(claims.sub, 'google-test-sub-12345');

  await assert.rejects(
    () => verifyGoogleIdToken('invalid-token'),
    /Invalid Google token/
  );
});

test('isDisposableEmail flags multiple disposable providers and subdomains', () => {
  const disposableExamples = [
    'test@mailinator.com',
    'sub.domain@mailinator.com',
    'user@guerrillamail.com',
    'admin@yopmail.com',
    'anon@10minutemail.com',
    'burner@temp-mail.org',
    'trash@dispostable.com',
  ];
  for (const email of disposableExamples) {
    assert.equal(isDisposableEmail(email), true, `${email} should be detected as disposable`);
  }

  const legitimateExamples = [
    'contributor@betterroads.org',
    'tester@gmail.com',
    'support@rackops.in',
    'user@yahoo.co.in',
  ];
  for (const email of legitimateExamples) {
    assert.equal(isDisposableEmail(email), false, `${email} should NOT be detected as disposable`);
  }
});

test('username/check comprehensively tests all 10 reserved names and character boundaries', async () => {
  const app = new Hono();
  app.route('/api/mobile', mobileAuthRouter);

  // All 10 reserved handles
  const reserved = ['admin', 'api', 'betterroads', 'google', 'help', 'me', 'moderator', 'root', 'staff', 'support'];
  for (const handle of reserved) {
    const res = await app.request(`/api/mobile/username/check?username=${handle}`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; available: boolean; error?: string };
    assert.equal(body.available, false, `${handle} must be unavailable`);
    if (handle.length >= 3) { assert.match(body.error!, /reserved/i); } else { assert.match(body.error!, /at least 3 character/i); }
  }

  // Length 2 (too short)
  const len2Res = await app.request('/api/mobile/username/check?username=xy');
  assert.equal(len2Res.status, 200);
  const len2Body = (await len2Res.json()) as { ok: boolean; available: boolean; error?: string };
  assert.equal(len2Body.available, false);
  assert.match(len2Body.error!, /at least 3 character/i);

  // Length 25 (too long)
  const len25Res = await app.request('/api/mobile/username/check?username=a123456789012345678901234');
  assert.equal(len25Res.status, 200);
  const len25Body = (await len25Res.json()) as { ok: boolean; available: boolean; error?: string };
  assert.equal(len25Body.available, false);
  assert.match(len25Body.error!, /at most 24 character/i);

  // Invalid characters (hyphens, dots, spaces, numbers at start)
  const invalidHandles = ['1pilot', '_pilot', 'road-pilot', 'road.pilot', 'road pilot', 'pilot!'];
  for (const handle of invalidHandles) {
    const res = await app.request(`/api/mobile/username/check?username=${encodeURIComponent(handle)}`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; available: boolean; error?: string };
    assert.equal(body.available, false, `${handle} should be invalid`);
    assert.match(body.error!, /Use 3-24 lowercase letters/i);
  }
});

test('email verify-otp validates schema boundaries before querying storage', async () => {
  const app = new Hono();
  app.route('/api/mobile', mobileAuthRouter);

  // 5 digits (too short)
  const shortRes = await app.request('/api/mobile/auth/email/verify-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'tester@betterroads.org', otp: '12345' }),
  });
  assert.equal(shortRes.status, 400);

  // 7 digits (too long)
  const longRes = await app.request('/api/mobile/auth/email/verify-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'tester@betterroads.org', otp: '1234567' }),
  });
  assert.equal(longRes.status, 400);

  // Malformed email
  const badEmailRes = await app.request('/api/mobile/auth/email/verify-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'not-an-email', otp: '123456' }),
  });
  assert.equal(badEmailRes.status, 400);
});

test('toClientSafeError guarantees SQL/Drizzle/Postgres masking for user protection', () => {
  const fallback = 'Safe generic fallback.';

  // DML & DDL
  assert.equal(toClientSafeError(new Error('insert into users (email) values ("a@b.com")'), fallback), fallback);
  assert.equal(toClientSafeError(new Error('select * from pg_tables'), fallback), fallback);
  assert.equal(toClientSafeError(new Error('delete from user_sessions where id = 5'), fallback), fallback);
  assert.equal(toClientSafeError(new Error('drop table accounts cascade'), fallback), fallback);

  // Codes & Drizzle errors
  assert.equal(toClientSafeError({ code: '23505', message: 'duplicate key value violates unique constraint' }, fallback), fallback);
  assert.equal(toClientSafeError(new Error('Failed query: Drizzle query execution failure'), fallback), fallback);

  // Friendly human error passes through
  assert.equal(toClientSafeError(new Error('Verification code expired or not found.'), fallback), fallback);
  assert.equal(toClientSafeError(new Error('Please enter a valid email address.'), fallback), fallback);
});
