import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeAuthError,
  isValidEmail,
  isValidOtp,
  isValidUsername,
  isValidDateOfBirth,
  calculateAge,
  parseCachedUserProfile,
  isCommonDisposableEmail,
  extractEmailDomain,
  RESERVED_USERNAMES,
  LAYOUT_CONSTRAINTS,
  CHROME_DEVTOOLS_PROFILES,
  resolveDeviceLayout,
} from './authValidation';

test('sanitizeAuthError blocks raw SQL queries, ORM errors, stack traces, and postgres codes', () => {
  const fallback = 'Custom fallback message.';
  
  // SQL DML & DDL leakage (mixed case)
  assert.equal(
    sanitizeAuthError('Failed query: insert into users (name) values ("foo")', fallback),
    fallback,
  );
  assert.equal(
    sanitizeAuthError('SELECT * FROM user_sessions WHERE id = 1', fallback),
    fallback,
  );
  assert.equal(
    sanitizeAuthError('DELETE FROM users WHERE id = 12', fallback),
    fallback,
  );
  assert.equal(
    sanitizeAuthError('UPDATE users SET email = null', fallback),
    fallback,
  );
  assert.equal(
    sanitizeAuthError('DROP TABLE contributors CASCADE', fallback),
    fallback,
  );
  assert.equal(
    sanitizeAuthError('TRUNCATE TABLE audit_log', fallback),
    fallback,
  );

  // Postgres codes & constraint violations
  assert.equal(
    sanitizeAuthError('duplicate key value violates unique constraint "users_email_unique"', fallback),
    fallback,
  );
  assert.equal(
    sanitizeAuthError('Error 23505: unique constraint violation', fallback),
    fallback,
  );
  assert.equal(
    sanitizeAuthError('DrizzleError: Query failed at connection.ts', fallback),
    fallback,
  );
  assert.equal(
    sanitizeAuthError('Postgres connection terminated unexpectedly', fallback),
    fallback,
  );

  // Stack trace lines
  assert.equal(
    sanitizeAuthError('Error: Invalid state at src/auth.ts:42', fallback),
    fallback,
  );
  assert.equal(
    sanitizeAuthError('Unhandled at /app/index.cjs:102:5', fallback),
    fallback,
  );

  // Friendly human messages must pass through unmodified
  assert.equal(
    sanitizeAuthError('Please enter a valid email address.', fallback),
    'Please enter a valid email address.',
  );

  // Raw Google Sign-In developer errors must be replaced with a friendly message
  assert.equal(
    sanitizeAuthError(
      'DEVELOPER_ERROR: Follow troubleshooting instructions at https://react-native-google-signin.github.io/docs/troubleshooting',
      fallback,
    ),
    'Google Sign-In is temporarily unavailable on this build. Please continue with Email OTP or guest mode.',
  );
  assert.equal(
    sanitizeAuthError('Verification code expired or not found. Please request a new code.', fallback),
    'Verification code expired or not found. Please request a new code.',
  );
  assert.equal(
    sanitizeAuthError('Google sign-in cancelled by user.', fallback),
    'Google sign-in cancelled by user.',
  );
  assert.equal(
    sanitizeAuthError('That email is already linked to another BetterRoads account.', fallback),
    'That email is already linked to another BetterRoads account.',
  );

  // Null, undefined, and non-string inputs
  assert.equal(sanitizeAuthError(null as unknown as string, fallback), fallback);
  assert.equal(sanitizeAuthError(undefined as unknown as string, fallback), fallback);
  assert.equal(sanitizeAuthError('' as unknown as string, fallback), fallback);
});

test('isValidEmail and disposable email detection covers format and throwaway providers', () => {
  // Valid emails
  assert.equal(isValidEmail('contributor@betterroads.org'), true);
  assert.equal(isValidEmail('user.name+tag@domain.co.in'), true);
  assert.equal(isValidEmail('  TEST.USER@GMAIL.COM  '), true);
  assert.equal(isValidEmail('a@b.cd'), true);

  // Invalid emails
  assert.equal(isValidEmail(''), false);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail('user@'), false);
  assert.equal(isValidEmail('@domain.com'), false);
  assert.equal(isValidEmail('user@domain'), false);
  assert.equal(isValidEmail('user space@domain.com'), false);
  assert.equal(isValidEmail('user@domain..com'), false);
  assert.equal(isValidEmail(null as unknown as string), false);
  assert.equal(isValidEmail('a'.repeat(250) + '@example.com'), false); // exceeds 254 chars

  // Domain extraction
  assert.equal(extractEmailDomain('user@betterroads.org'), 'betterroads.org');
  assert.equal(extractEmailDomain('user@SUB.DOMAIN.COM'), 'sub.domain.com');
  assert.equal(extractEmailDomain('not-an-email'), null);
  assert.equal(extractEmailDomain(''), null);

  // Disposable domain detection
  assert.equal(isCommonDisposableEmail('tester@mailinator.com'), true);
  assert.equal(isCommonDisposableEmail('user@guerrillamail.com'), true);
  assert.equal(isCommonDisposableEmail('junk@yopmail.com'), true);
  assert.equal(isCommonDisposableEmail('temp@10minutemail.com'), true);
  assert.equal(isCommonDisposableEmail('burner@tempmail.com'), true);
  assert.equal(isCommonDisposableEmail('valid@betterroads.org'), false);
  assert.equal(isCommonDisposableEmail('user@gmail.com'), false);
});

test('isValidOtp strictly enforces 6-digit numeric verification codes', () => {
  assert.equal(isValidOtp('123456'), true);
  assert.equal(isValidOtp('000000'), true);
  assert.equal(isValidOtp('999999'), true);
  assert.equal(isValidOtp(' 987654 '), true); // with outer whitespace

  // Invalid OTPs
  assert.equal(isValidOtp('12345'), false); // 5 digits
  assert.equal(isValidOtp('1234567'), false); // 7 digits
  assert.equal(isValidOtp('12a456'), false); // contains letters
  assert.equal(isValidOtp('abcdef'), false); // all letters
  assert.equal(isValidOtp('-12345'), false); // negative symbol
  assert.equal(isValidOtp('12 345'), false); // inner space
  assert.equal(isValidOtp(''), false);
  assert.equal(isValidOtp(null as unknown as string), false);
});

test('isValidUsername validates handle rules, exact boundary lengths, and reserved names', () => {
  // Valid usernames
  assert.equal(isValidUsername('road_pilot_42').valid, true);
  assert.equal(isValidUsername('scout99').valid, true);
  assert.equal(isValidUsername('nh_cruiser').valid, true);
  assert.equal(isValidUsername('abc').valid, true); // exactly 3 chars (min)
  assert.equal(isValidUsername('a12345678901234567890123').valid, true); // exactly 24 chars (max)

  // Too short (< 3 chars)
  assert.equal(isValidUsername('ab').valid, false);
  assert.match(isValidUsername('ab').error!, /between 3 and 24 characters/);
  assert.equal(isValidUsername('a').valid, false);

  // Too long (> 24 chars)
  assert.equal(isValidUsername('a123456789012345678901234').valid, false); // 25 chars
  assert.match(isValidUsername('a123456789012345678901234').error!, /between 3 and 24 characters/);

  // Must start with letter
  assert.equal(isValidUsername('9road_runner').valid, false);
  assert.equal(isValidUsername('_route_scout').valid, false);

  // Invalid characters
  assert.equal(isValidUsername('road-pilot').valid, false); // hyphens not allowed
  assert.equal(isValidUsername('road.pilot').valid, false); // dots not allowed
  assert.equal(isValidUsername('road pilot').valid, false); // spaces not allowed
  assert.equal(isValidUsername('road@pilot').valid, false); // symbols not allowed
  assert.equal(isValidUsername('road!pilot').valid, false); // punctuation not allowed

  // Reserved usernames - tested individually
  for (const reserved of RESERVED_USERNAMES) {
    const res = isValidUsername(reserved);
    assert.equal(res.valid, false, `${reserved} should be marked as reserved`);
    assert.match(res.error!, /reserved/);
  }
});

test('isValidDateOfBirth and calculateAge handle leap years, boundary ages, and calendar checks', () => {
  // Valid leap year DOB
  assert.equal(isValidDateOfBirth('2004-02-29', 12).valid, true);
  assert.equal(isValidDateOfBirth('2000-02-29', 12).valid, true);

  // Invalid non-leap year Feb 29
  assert.equal(isValidDateOfBirth('2003-02-29', 12).valid, false);
  assert.equal(isValidDateOfBirth('1900-02-29', 12).valid, false);

  // 30-day month checks (April, June, September, November have 30 days)
  assert.equal(isValidDateOfBirth('2000-04-30', 12).valid, true);
  assert.equal(isValidDateOfBirth('2000-04-31', 12).valid, false);
  assert.equal(isValidDateOfBirth('2000-06-31', 12).valid, false);
  assert.equal(isValidDateOfBirth('2000-09-31', 12).valid, false);
  assert.equal(isValidDateOfBirth('2000-11-31', 12).valid, false);

  // Invalid formatting / garbage strings
  assert.equal(isValidDateOfBirth('15-01-2000').valid, false);
  assert.equal(isValidDateOfBirth('2000/01/15').valid, false);
  assert.equal(isValidDateOfBirth('invalid').valid, false);
  assert.equal(isValidDateOfBirth('').valid, false);
  assert.equal(isValidDateOfBirth(null as unknown as string).valid, false);

  // Future date check
  const nextYear = new Date().getFullYear() + 1;
  assert.equal(isValidDateOfBirth(`${nextYear}-01-01`, 12).valid, false);

  // Age calculation logic
  const now = new Date();
  const birthYear18 = now.getFullYear() - 18;
  const monthStr = String(now.getMonth() + 1).padStart(2, '0');
  const dayStr = String(now.getDate()).padStart(2, '0');
  
  // Exact birthday today (should be exactly 18)
  const ageExact = calculateAge(`${birthYear18}-${monthStr}-${dayStr}`);
  assert.equal(ageExact, 18);

  // Implausible age (> 120 years)
  assert.equal(isValidDateOfBirth('1890-01-01', 12).valid, false);
  assert.match(isValidDateOfBirth('1890-01-01', 12).error!, /valid birth year/);
});

test('parseCachedUserProfile validates JSON structure and rejects malformed records', () => {
  const validProfile = {
    id: 42,
    publicId: 'br_abcdef1234567890',
    username: 'route_scout_99',
    name: 'Rahul Sharma',
    email: 'rahul@example.com',
    googleLinked: false,
    phoneLinked: false,
    dateOfBirth: '1995-06-20',
    age: 31,
    gender: 'male',
    genderSelfDescription: null,
    city: 'Bengaluru, KA',
    publicLeaderboard: true,
  };

  const parsed = parseCachedUserProfile(JSON.stringify(validProfile));
  assert.ok(parsed);
  assert.equal(parsed.id, 42);
  assert.equal(parsed.username, 'route_scout_99');

  // Corrupted / malformed JSON returns null safely
  assert.equal(parseCachedUserProfile(null), null);
  assert.equal(parseCachedUserProfile(''), null);
  assert.equal(parseCachedUserProfile('{ malformed json'), null);

  // Missing required primary keys
  assert.equal(parseCachedUserProfile(JSON.stringify({ id: 'not-a-number' })), null);
  assert.equal(parseCachedUserProfile(JSON.stringify({ id: 1 })), null);
  assert.equal(parseCachedUserProfile(JSON.stringify({ id: 1, publicId: 'br_123' })), null);
  assert.equal(parseCachedUserProfile(JSON.stringify({ id: 1, publicId: 'br_123', username: 'test' })), null);
});

test('LAYOUT_CONSTRAINTS constants protect responsive hierarchy', () => {
  assert.equal(LAYOUT_CONSTRAINTS.COMPACT_HEIGHT_MAX, 740);
  assert.equal(LAYOUT_CONSTRAINTS.ONBOARDING_MAX_WIDTH, 480);
  assert.equal(LAYOUT_CONSTRAINTS.DASHBOARD_MAX_WIDTH, 520);
});

test('CHROME_DEVTOOLS_PROFILES covers all 13 canonical device presets and resolveDeviceLayout enforces boundaries', () => {
  assert.equal(CHROME_DEVTOOLS_PROFILES.length, 13);

  // iPhone SE: compact mobile (375x667)
  const iphoneSe = resolveDeviceLayout(375, 667);
  assert.equal(iphoneSe.isCompactHeight, true);
  assert.equal(iphoneSe.contentWidth, 375);
  assert.equal(iphoneSe.dashboardWidth, 375);
  assert.equal(iphoneSe.isTablet, false);

  // Samsung Galaxy A55: standard/large mobile (440x956)
  const a55 = resolveDeviceLayout(440, 956);
  assert.equal(a55.isCompactHeight, false);
  assert.equal(a55.contentWidth, 440);
  assert.equal(a55.dashboardWidth, 440);
  assert.equal(a55.isTablet, false);

  // Pixel 9 / Pixel 9 Pro (412x915)
  const pixel9 = resolveDeviceLayout(412, 915);
  assert.equal(pixel9.isCompactHeight, false);
  assert.equal(pixel9.contentWidth, 412);

  // Pixel 9 Pro Fold (892x1080): foldable
  const fold = resolveDeviceLayout(892, 1080);
  assert.equal(fold.isCompactHeight, false);
  assert.equal(fold.contentWidth, 480, 'Must clamp to 480 max width for reading ergonomics');
  assert.equal(fold.dashboardWidth, 520, 'Must clamp to 520 max width for dashboard');
  assert.equal(fold.isFoldable, true);

  // iPad Mini (768x1024): tablet
  const ipadMini = resolveDeviceLayout(768, 1024);
  assert.equal(ipadMini.contentWidth, 480);
  assert.equal(ipadMini.dashboardWidth, 520);
  assert.equal(ipadMini.isTablet, true);

  // Nest Hub Max (1280x800): smart display / wide screen
  const nestHub = resolveDeviceLayout(1280, 800);
  assert.equal(nestHub.contentWidth, 480);
  assert.equal(nestHub.dashboardWidth, 520);
  assert.equal(nestHub.isDesktopOrDisplay, true);

  // Test every profile in the catalog
  for (const profile of CHROME_DEVTOOLS_PROFILES) {
    const layout = resolveDeviceLayout(profile.width, profile.height);
    assert.ok(layout.contentWidth <= 480, `${profile.name} contentWidth must be clamped <= 480`);
    assert.ok(layout.dashboardWidth <= 520, `${profile.name} dashboardWidth must be clamped <= 520`);
  }
});
