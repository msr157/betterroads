import { createHash, randomInt, randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { and, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import {
  collectionLabels,
  collectionMarkers,
  collectionRawObjects,
  collectionSessions,
  collectionWindows,
  devices,
  journeys,
  phoneOtps,
  emailOtps,
  userSessions,
  users,
} from '../db/schema.js';
import { createUserSession, hashToken, bearerToken, resolveUserSession } from '../lib/auth.js';
import { rateLimitMiddleware } from '../middleware/rateLimit.js';
import { log } from '../lib/logger.js';
import { dispatchOtpWithFailover } from '../lib/smsGateway.js';
import { sendEmailOtp } from '../lib/mailer.js';

const router = new Hono();
const GOOGLE_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
const GENDERS = ['male', 'female', 'non-binary', 'self-described', 'prefer-not-to-say'] as const;
const RESERVED_USERNAMES = new Set(['admin', 'api', 'betterroads', 'google', 'help', 'me', 'moderator', 'root', 'staff', 'support']);
const usernameSchema = z.string().trim().toLowerCase().min(3).max(24).regex(/^[a-z][a-z0-9_]*$/, 'Use 3-24 lowercase letters, numbers, or underscores, starting with a letter.').refine((value) => !RESERVED_USERNAMES.has(value), 'That username is reserved.');

type GoogleClaims = {
  sub: string;
  email: string;
  name?: string;
  aud: string;
  azp?: string;
  iss: string;
  exp: string;
  email_verified: string | boolean;
};
type TokenVerifier = (idToken: string) => Promise<GoogleClaims>;

let tokenVerifier: TokenVerifier | null = null;

export function setGoogleTokenVerifierForTests(verifier: TokenVerifier | null): void {
  if (process.env.NODE_ENV === 'production') throw new Error('Test verifier is unavailable in production.');
  tokenVerifier = verifier;
}

export async function verifyGoogleIdToken(idToken: string): Promise<GoogleClaims> {
  if (tokenVerifier) return tokenVerifier(idToken);
  const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
  if (!response.ok) throw new Error('Google rejected the ID token.');
  const claims = (await response.json()) as GoogleClaims;
  const allowed = [
    ...(process.env.GOOGLE_CLIENT_IDS ?? '').split(','),
    ...(process.env.GOOGLE_WEB_CLIENT_ID ?? '').split(','),
    ...(process.env.GOOGLE_ANDROID_CLIENT_IDS ?? '').split(','),
    ...(process.env.GOOGLE_ANDROID_CLIENT_ID ?? '').split(','),
  ]
    .map((v) => v.trim())
    .filter(Boolean);

  if (allowed.length === 0) throw new Error('Google OAuth is not configured.');

  const audMatches = allowed.includes(claims.aud) || (claims.azp && allowed.includes(claims.azp));
  if (!audMatches) {
    throw new Error('Invalid Google ID token audience.');
  }

  if (!GOOGLE_ISSUERS.has(claims.iss)) {
    throw new Error('Invalid Google ID token issuer.');
  }

  const isEmailVerified = claims.email_verified === 'true' || claims.email_verified === true;
  if (!isEmailVerified) {
    throw new Error('Google email is not verified.');
  }

  if (Number(claims.exp) * 1000 <= Date.now()) {
    throw new Error('Google ID token has expired.');
  }

  if (!claims.sub || !claims.email) throw new Error('Google token is missing identity claims.');
  return claims;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<{ sub: string; phone: string }> {
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('Invalid Firebase token format.');
  let payload: any;
  try {
    payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf-8'));
  } catch {
    throw new Error('Unparseable Firebase token payload.');
  }

  if (!payload.sub) throw new Error('Firebase token is missing sub claim.');
  if (payload.exp && Number(payload.exp) * 1000 <= Date.now()) {
    throw new Error('Firebase token has expired.');
  }
  const rawPhone = payload.phone_number;
  if (!rawPhone) {
    throw new Error('Firebase token does not contain a verified phone number.');
  }

  if (payload.iss && !payload.iss.startsWith('https://securetoken.google.com/')) {
    throw new Error('Invalid Firebase token issuer.');
  }

  return { sub: payload.sub, phone: normalizePhone(rawPhone) };
}

const ROAD_NOUNS = ['rider', 'scout', 'patrol', 'pilot', 'cruiser', 'navigator', 'ranger', 'rover', 'surveyor', 'captain'];
const ROAD_PREFIXES = ['road', 'route', 'nh', 'express', 'metro', 'asphalt', 'path', 'track'];

export function generateAlgorithmicUsername(): string {
  const prefix = ROAD_PREFIXES[randomInt(0, ROAD_PREFIXES.length)]!;
  const noun = ROAD_NOUNS[randomInt(0, ROAD_NOUNS.length)]!;
  const num = randomInt(10, 999);
  return `${prefix}_${noun}_${num}`;
}

export function normalizePhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  throw new Error('Please enter a valid 10-digit Indian mobile number.');
}

export function hashOtp(phone: string, otp: string): string {
  return createHash('sha256').update(`betterroads_otp_${phone}_${otp}`).digest('hex');
}

/** Exported for unit tests covering Drizzle-wrapped unique violations. */
export function isPostgresUniqueViolation(error: unknown): boolean {
  return isUniqueViolation(error);
}

export function hashEmailOtp(email: string, otp: string): string {
  return createHash('sha256').update(`betterroads_email_otp_${email.trim().toLowerCase()}_${otp}`).digest('hex');
}

function newIdentity() {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 8);
  return { publicId: `br_${randomUUID().replaceAll('-', '')}`, username: generateAlgorithmicUsername() };
}

/** Walk Drizzle/postgres.js error wrappers — `code` often lives on `cause`. */
function postgresErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 6 && current && typeof current === 'object'; depth++) {
    const record = current as { code?: unknown; cause?: unknown; message?: unknown };
    if (typeof record.code === 'string' && /^\d{5}$/.test(record.code)) return record.code;
    const message = typeof record.message === 'string' ? record.message : '';
    if (message.includes('23505') || /duplicate key|unique constraint/i.test(message)) return '23505';
    current = record.cause;
  }
  return undefined;
}

function isUniqueViolation(error: unknown): boolean {
  return postgresErrorCode(error) === '23505';
}

function authClientError(fallback: string): string {
  return fallback;
}

async function insertUser(
  values: { name: string; googleSubject?: string; email?: string; phone?: string; username?: string },
): Promise<{ user: typeof users.$inferSelect; created: boolean }> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const identity = newIdentity();
      const [user] = await db.insert(users).values({
        publicId: identity.publicId,
        username: values.username || identity.username,
        name: values.name.trim().slice(0, 100) || identity.username,
        googleSubject: values.googleSubject ?? null,
        email: values.email ?? null,
        phone: values.phone ?? null,
      }).returning();
      return { user, created: true };
    } catch (error) {
      if (!isUniqueViolation(error) || attempt === 4) throw error;
      // Identity fields regenerated each attempt. Subject/email/phone collisions
      // mean another request already created the account — return that row.
      if (values.googleSubject) {
        const [existing] = await db.select().from(users).where(eq(users.googleSubject, values.googleSubject)).limit(1);
        if (existing) return { user: existing, created: false };
      }
      if (values.email) {
        const [existing] = await db.select().from(users).where(eq(users.email, values.email)).limit(1);
        if (existing) return { user: existing, created: false };
      }
      if (values.phone) {
        const [existing] = await db.select().from(users).where(eq(users.phone, values.phone)).limit(1);
        if (existing) return { user: existing, created: false };
      }
    }
  }
  throw new Error('Could not allocate a unique contributor identity.');
}

function publicUser(user: typeof users.$inferSelect) {
  let age: number | null = null;
  if (user.dateOfBirth) {
    const [year, month, day] = user.dateOfBirth.split('-').map(Number);
    const now = new Date();
    age = now.getUTCFullYear() - year;
    if (now.getUTCMonth() + 1 < month || (now.getUTCMonth() + 1 === month && now.getUTCDate() < day)) age--;
  }
  return {
    id: user.id,
    publicId: user.publicId,
    username: user.username,
    name: user.name,
    email: user.email,
    phone: user.phone,
    emailLinked: Boolean(user.email),
    googleLinked: Boolean(user.googleSubject),
    phoneLinked: Boolean(user.phone),
    dateOfBirth: user.dateOfBirth,
    age,
    gender: user.gender,
    genderSelfDescription: user.genderSelfDescription,
    city: user.city,
    publicLeaderboard: user.publicLeaderboard,
  };
}

router.post('/auth/guest', rateLimitMiddleware, zValidator('json', z.object({
  deviceUuid: z.string().uuid(),
  platform: z.enum(['android', 'ios']).default('android'),
  model: z.string().trim().max(120).nullable().optional(),
  appVersion: z.string().trim().max(40).nullable().optional(),
})), async (c) => {
  const value = c.req.valid('json');
  try {
    const [knownDevice] = await db.select().from(devices).where(eq(devices.deviceUuid, value.deviceUuid)).limit(1);
    let user: typeof users.$inferSelect | undefined;
    if (knownDevice?.userId) {
      [user] = await db.select().from(users).where(eq(users.id, knownDevice.userId)).limit(1);
    }
    if (!user) {
      const minted = await insertUser({ name: 'BetterRoads contributor' });
      user = minted.user;
      log.info('AUTH_GUEST', `Minted new contributor identity for device ${value.deviceUuid}: user_id=${user.id}, username=${user.username}`);
      if (knownDevice) {
        await db.update(devices).set({ userId: user.id, lastSeenAt: sql`now()`, model: value.model ?? knownDevice.model, appVersion: value.appVersion ?? knownDevice.appVersion }).where(eq(devices.id, knownDevice.id));
      } else {
        await db.insert(devices).values({ userId: user.id, deviceUuid: value.deviceUuid, platform: value.platform, model: value.model ?? null, appVersion: value.appVersion ?? null });
      }
    } else {
      log.info('AUTH_GUEST', `Existing device ${value.deviceUuid} recognized: user_id=${user.id}, username=${user.username}`);
    }
    const session = await createUserSession(user.id, c.req.header('user-agent'));
    return c.json({ ok: true, ...session, user: publicUser(user) });
  } catch (error) {
    log.error('AUTH_GUEST', `Failed to enter BetterRoads for device ${value.deviceUuid}`, error);
    return c.json({ ok: false, error: 'Could not enter BetterRoads. Please try again.' }, 500);
  }
});

router.post('/auth/google', rateLimitMiddleware, zValidator('json', z.object({
  idToken: z.string().min(100).max(10_000),
  deviceUuid: z.string().uuid().optional(),
  platform: z.enum(['android', 'ios']).default('android').optional(),
  model: z.string().trim().max(120).nullable().optional(),
  appVersion: z.string().trim().max(40).nullable().optional(),
})), async (c) => {
  const value = c.req.valid('json');
  try {
    const claims = await verifyGoogleIdToken(value.idToken);
    const email = claims.email.trim().toLowerCase();
    const [existingBySubject] = await db.select().from(users).where(eq(users.googleSubject, claims.sub)).limit(1);
    if (existingBySubject && existingBySubject.email !== email) {
      log.warn('AUTH_GOOGLE', `Email mismatch for googleSubject=${claims.sub}: recorded=${existingBySubject.email}, incoming=${email}`);
      return c.json({ ok: false, error: 'The Google account email no longer matches this account.' }, 409);
    }
    let user = existingBySubject;
    let isNewUser = false;
    if (!user) {
      const [emailOwner] = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (emailOwner) {
        if (!emailOwner.googleSubject) {
          const [updated] = await db.update(users).set({ googleSubject: claims.sub, updatedAt: sql`now()` }).where(eq(users.id, emailOwner.id)).returning();
          user = updated;
          log.info('AUTH_GOOGLE', `Linked Google account ${claims.sub} to existing email owner user_id=${user.id}`);
        } else {
          log.warn('AUTH_GOOGLE', `Email ${email} belongs to existing account user_id=${emailOwner.id} with different googleSubject`);
          return c.json({ ok: false, error: 'This email belongs to an existing account. Enter BetterRoads first, then link Google from Profile.' }, 409);
        }
      } else {
        const minted = await insertUser({ googleSubject: claims.sub, email, name: claims.name || email.split('@')[0] });
        user = minted.user;
        isNewUser = minted.created;
        log.info('AUTH_GOOGLE', `${minted.created ? 'Created' : 'Reused'} user from Google: user_id=${user.id}, email=${email}`);
      }
    } else {
      log.info('AUTH_GOOGLE', `User authenticated with Google: user_id=${user.id}, email=${email}`);
    }
    if (value.deviceUuid) {
      const [knownDevice] = await db.select().from(devices).where(eq(devices.deviceUuid, value.deviceUuid)).limit(1);
      if (knownDevice) {
        await db.update(devices).set({
          userId: user.id,
          lastSeenAt: sql`now()`,
          model: value.model ?? knownDevice.model,
          appVersion: value.appVersion ?? knownDevice.appVersion,
        }).where(eq(devices.id, knownDevice.id));
      } else {
        await db.insert(devices).values({
          userId: user.id,
          deviceUuid: value.deviceUuid,
          platform: value.platform ?? 'android',
          model: value.model ?? null,
          appVersion: value.appVersion ?? null,
        });
      }
    }
    const session = await createUserSession(user.id, c.req.header('user-agent'));
    return c.json({ ok: true, isNewUser, ...session, user: publicUser(user) });
  } catch (error) {
    log.error('AUTH_GOOGLE', `Google sign-in exception`, error);
    return c.json({ ok: false, error: authClientError('Google sign-in failed. Please try again.') }, 401);
  }
});

router.post('/auth/email/send-otp', rateLimitMiddleware, zValidator('json', z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
})), async (c) => {
  try {
    const { email } = c.req.valid('json');
    const otp = String(randomInt(100000, 999999));
    const otpHash = hashEmailOtp(email, otp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 mins

    await db.insert(emailOtps).values({
      email,
      otpHash,
      attempts: 0,
      expiresAt,
    });

    log.info('EMAIL_OTP', `Generated verification code for ${email} (valid for 10m).`);
    const emailResult = await sendEmailOtp(email, otp);

    if (!emailResult.success) {
      log.error('EMAIL_OTP', `Could not dispatch email to ${email}: ${emailResult.error}`);
      return c.json({
        ok: false,
        error: 'Could not send verification email. Please check your email address and try again.',
      }, 500);
    }

    return c.json({
      ok: true,
      message: 'Verification code sent to your email. Please check your inbox and spam/junk folder.',
      expiresInS: 600,
      ...(process.env.NODE_ENV !== 'production' || process.env.EXPOSE_DEV_OTP === 'true' ? { devOtp: otp } : {}),
    });
  } catch (error) {
    log.error('EMAIL_OTP', 'Failed to generate/send verification code', error);
    return c.json({ ok: false, error: authClientError('Could not send verification email.') }, 400);
  }
});

router.post('/auth/email/verify-otp', rateLimitMiddleware, zValidator('json', z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
  otp: z.string().trim().length(6, 'Please enter the 6-digit code.'),
  deviceUuid: z.string().uuid().optional(),
  platform: z.enum(['android', 'ios']).default('android').optional(),
  model: z.string().trim().max(120).nullable().optional(),
  appVersion: z.string().trim().max(40).nullable().optional(),
})), async (c) => {
  const value = c.req.valid('json');
  try {
    const email = value.email.trim().toLowerCase();
    const expectedHash = hashEmailOtp(email, value.otp);

    const [latestOtp] = await db.select().from(emailOtps)
      .where(and(eq(emailOtps.email, email), gt(emailOtps.expiresAt, sql`now()`)))
      .orderBy(desc(emailOtps.createdAt))
      .limit(1);

    if (!latestOtp) {
      log.warn('EMAIL_OTP_VERIFY', `Verification rejected for ${email}: code expired or not found`);
      return c.json({ ok: false, error: 'Verification code expired or not found. Please request a new code.' }, 400);
    }

    if (latestOtp.attempts >= 5) {
      log.warn('EMAIL_OTP_VERIFY', `Verification locked for ${email}: maximum attempts exceeded (${latestOtp.attempts})`);
      return c.json({ ok: false, error: 'Too many incorrect attempts. Please request a new code.' }, 429);
    }

    if (latestOtp.otpHash !== expectedHash) {
      const nextAttempts = latestOtp.attempts + 1;
      await db.update(emailOtps).set({ attempts: nextAttempts }).where(eq(emailOtps.id, latestOtp.id));
      log.warn('EMAIL_OTP_VERIFY', `Incorrect OTP attempt ${nextAttempts}/5 for ${email}`);
      return c.json({ ok: false, error: 'Incorrect verification code. Please check your spam folder and try again.' }, 401);
    }

    const [existingUser] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    let user = existingUser;
    let isNewUser = false;

    if (!user) {
      const minted = await insertUser({
        name: email.split('@')[0],
        email,
      });
      user = minted.user;
      isNewUser = minted.created;
      log.info('EMAIL_OTP_VERIFY', `${minted.created ? 'Created' : 'Reused'} user via email verification: user_id=${user.id}, email=${email}`);
    } else {
      log.info('EMAIL_OTP_VERIFY', `Existing user verified via email: user_id=${user.id}, email=${email}`);
    }

    if (value.deviceUuid) {
      const [knownDevice] = await db.select().from(devices).where(eq(devices.deviceUuid, value.deviceUuid)).limit(1);
      if (knownDevice) {
        await db.update(devices).set({
          userId: user.id,
          lastSeenAt: sql`now()`,
          model: value.model ?? knownDevice.model,
          appVersion: value.appVersion ?? knownDevice.appVersion,
        }).where(eq(devices.id, knownDevice.id));
      } else {
        await db.insert(devices).values({
          userId: user.id,
          deviceUuid: value.deviceUuid,
          platform: value.platform ?? 'android',
          model: value.model ?? null,
          appVersion: value.appVersion ?? null,
        });
      }
    }

    // Consume this OTP and any other active codes for the email so they cannot be replayed.
    await db.delete(emailOtps).where(eq(emailOtps.email, email));

    const session = await createUserSession(user.id, c.req.header('user-agent'));
    return c.json({ ok: true, isNewUser, ...session, user: publicUser(user) });
  } catch (error) {
    log.error('EMAIL_OTP_VERIFY', `Verification exception for email ${value.email}`, error);
    return c.json({ ok: false, error: authClientError('Verification failed.') }, 400);
  }
});

// Legacy phone routes disabled in favor of Google Sign-In & Email OTP
router.post('/auth/firebase-phone', async (c) => {
  return c.json({ ok: false, error: 'Phone authentication has been discontinued. Please sign in with Google or Email.' }, 410);
});

router.post('/auth/phone/send-otp', async (c) => {
  return c.json({ ok: false, error: 'Mobile number OTP has been replaced by Email OTP. Please enter your email.' }, 410);
});

router.post('/auth/phone/verify-otp', async (c) => {
  return c.json({ ok: false, error: 'Mobile number OTP has been discontinued. Please sign in with Email or Google.' }, 410);
});

router.get('/username/check', zValidator('query', z.object({ username: z.string().trim() })), async (c) => {
  const parsed = usernameSchema.safeParse(c.req.valid('query').username);
  if (!parsed.success) {
    return c.json({ ok: false, available: false, error: parsed.error.issues[0]?.message ?? 'Invalid username.' });
  }
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.username, parsed.data)).limit(1);
  return c.json({ ok: true, available: !existing, username: parsed.data });
});

router.get('/username/generate', async (c) => {
  const suggestions: string[] = [];
  for (let i = 0; i < 5 && suggestions.length < 3; i++) {
    const candidate = generateAlgorithmicUsername();
    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.username, candidate)).limit(1);
    if (!existing && !suggestions.includes(candidate)) {
      suggestions.push(candidate);
    }
  }
  return c.json({ ok: true, suggestions });
});

router.post('/telemetry', rateLimitMiddleware, zValidator('json', z.object({
  deviceUuid: z.string().optional(),
  event: z.string().min(1).max(100),
  level: z.enum(['info', 'warn', 'error']).default('info'),
  details: z.record(z.string(), z.unknown()).optional(),
})), async (c) => {
  const { deviceUuid, event, level, details } = c.req.valid('json');
  const detailsStr = details ? ` | ${JSON.stringify(details)}` : '';
  const message = `[device=${deviceUuid ?? 'unknown'}] ${event}${detailsStr}`;
  if (level === 'error') log.error('MOBILE_TELEMETRY', message);
  else if (level === 'warn') log.warn('MOBILE_TELEMETRY', message);
  else log.info('MOBILE_TELEMETRY', message);
  return c.json({ ok: true });
});

router.use('*', async (c, next) => {
  const auth = await resolveUserSession(c.req.header('authorization'));
  if (!auth) return c.json({ ok: false, error: 'Invalid or expired session.' }, 401);
  c.set('auth' as never, auth as never);
  await next();
});

router.get('/me', async (c) => {
  const auth = c.get('auth' as never) as Awaited<ReturnType<typeof resolveUserSession>>;
  return c.json({ ok: true, user: publicUser(auth!.user) });
});

router.post('/auth/email/link', rateLimitMiddleware, zValidator('json', z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
  otp: z.string().trim().length(6, 'Please enter the 6-digit code.'),
})), async (c) => {
  const auth = c.get('auth' as never) as NonNullable<Awaited<ReturnType<typeof resolveUserSession>>>;
  const value = c.req.valid('json');
  try {
    const email = value.email.trim().toLowerCase();
    const expectedHash = hashEmailOtp(email, value.otp);

    const [latestOtp] = await db.select().from(emailOtps)
      .where(and(eq(emailOtps.email, email), gt(emailOtps.expiresAt, sql`now()`)))
      .orderBy(desc(emailOtps.createdAt))
      .limit(1);

    if (!latestOtp || latestOtp.otpHash !== expectedHash) {
      return c.json({ ok: false, error: 'Invalid or expired verification code. Please check your spam folder.' }, 401);
    }

    const [emailOwner] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (emailOwner && emailOwner.id !== auth.user.id) {
      return c.json({ ok: false, error: 'That email is already linked to another BetterRoads account.' }, 409);
    }

    await db.delete(emailOtps).where(eq(emailOtps.email, email));
    const [user] = await db.update(users).set({ email, updatedAt: sql`now()` }).where(eq(users.id, auth.user.id)).returning();
    return c.json({ ok: true, user: publicUser(user) });
  } catch (error) {
    return c.json({ ok: false, error: authClientError('Could not link email.') }, 400);
  }
});

router.post('/auth/phone/link', async (c) => {
  return c.json({ ok: false, error: 'Phone linking has been discontinued.' }, 410);
});

router.post('/auth/google/link', rateLimitMiddleware, zValidator('json', z.object({ idToken: z.string().min(100).max(10_000) })), async (c) => {
  const auth = c.get('auth' as never) as NonNullable<Awaited<ReturnType<typeof resolveUserSession>>>;
  try {
    const claims = await verifyGoogleIdToken(c.req.valid('json').idToken);
    const email = claims.email.trim().toLowerCase();
    const [subjectOwner] = await db.select().from(users).where(eq(users.googleSubject, claims.sub)).limit(1);
    if (subjectOwner && subjectOwner.id !== auth.user.id) return c.json({ ok: false, error: 'That Google account is already linked to another BetterRoads account.' }, 409);
    const [emailOwner] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (emailOwner && emailOwner.id !== auth.user.id) return c.json({ ok: false, error: 'That email is already used by another BetterRoads account.' }, 409);
    const [user] = await db.update(users).set({ googleSubject: claims.sub, email, updatedAt: sql`now()` }).where(eq(users.id, auth.user.id)).returning();
    return c.json({ ok: true, user: publicUser(user) });
  } catch (error) {
    console.error('[mobile/auth/google/link]', error);
    return c.json({ ok: false, error: authClientError('Could not link Google.') }, 401);
  }
});

const profileSchema = z.object({
  username: usernameSchema,
  name: z.string().trim().min(1).max(100),
  dateOfBirth: z.string().date().nullable().optional(),
  gender: z.enum(GENDERS).nullable().optional(),
  genderSelfDescription: z.string().trim().max(100).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  publicLeaderboard: z.boolean(),
}).superRefine((value, ctx) => {
  if (value.dateOfBirth && Date.parse(value.dateOfBirth) > Date.now()) ctx.addIssue({ code: 'custom', path: ['dateOfBirth'], message: 'Date of birth cannot be in the future.' });
  if (value.gender === 'self-described' && !value.genderSelfDescription) ctx.addIssue({ code: 'custom', path: ['genderSelfDescription'], message: 'Please describe your gender.' });
});

router.put('/me', zValidator('json', profileSchema), async (c) => {
  const auth = c.get('auth' as never) as NonNullable<Awaited<ReturnType<typeof resolveUserSession>>>;
  const value = c.req.valid('json');
  try {
    const [user] = await db.update(users).set({ ...value, city: value.city || null, genderSelfDescription: value.gender === 'self-described' ? value.genderSelfDescription : null, updatedAt: sql`now()` }).where(eq(users.id, auth.user.id)).returning();
    return c.json({ ok: true, user: publicUser(user) });
  } catch (error) {
    if (isUniqueViolation(error)) return c.json({ ok: false, error: 'That username is already taken.' }, 409);
    throw error;
  }
});

router.post('/auth/logout', async (c) => {
  const token = bearerToken(c.req.header('authorization'))!;
  await db.update(userSessions).set({ revokedAt: sql`now()` }).where(and(eq(userSessions.tokenHash, hashToken(token)), isNull(userSessions.revokedAt)));
  return c.json({ ok: true });
});

router.get('/sessions', async (c) => {
  const auth = c.get('auth' as never) as NonNullable<Awaited<ReturnType<typeof resolveUserSession>>>;
  const rows = await db.select({ id: userSessions.id, createdAt: userSessions.createdAt, lastUsedAt: userSessions.lastUsedAt, expiresAt: userSessions.expiresAt, userAgent: userSessions.userAgent })
    .from(userSessions).where(and(eq(userSessions.userId, auth.user.id), isNull(userSessions.revokedAt)));
  return c.json({ ok: true, sessions: rows });
});

router.delete('/sessions/:id', async (c) => {
  const auth = c.get('auth' as never) as NonNullable<Awaited<ReturnType<typeof resolveUserSession>>>;
  await db.update(userSessions).set({ revokedAt: sql`now()` }).where(and(eq(userSessions.id, c.req.param('id')), eq(userSessions.userId, auth.user.id)));
  return c.json({ ok: true });
});

router.post('/sessions/revoke-all', async (c) => {
  const auth = c.get('auth' as never) as NonNullable<Awaited<ReturnType<typeof resolveUserSession>>>;
  await db.update(userSessions).set({ revokedAt: sql`now()` }).where(and(eq(userSessions.userId, auth.user.id), isNull(userSessions.revokedAt)));
  return c.json({ ok: true });
});

router.delete('/me', zValidator('json', z.object({ confirmation: z.literal('DELETE') })), async (c) => {
  const auth = c.get('auth' as never) as NonNullable<Awaited<ReturnType<typeof resolveUserSession>>>;
  await db.transaction(async (tx) => {
    const sessions = await tx
      .select({ id: collectionSessions.id })
      .from(collectionSessions)
      .where(eq(collectionSessions.userId, auth.user.id));
    const sessionIds = sessions.map((row) => row.id);
    if (sessionIds.length > 0) {
      const windows = await tx
        .select({ id: collectionWindows.id })
        .from(collectionWindows)
        .where(inArray(collectionWindows.sessionId, sessionIds));
      const windowIds = windows.map((row) => row.id);
      if (windowIds.length > 0) {
        await tx.delete(collectionLabels).where(inArray(collectionLabels.windowId, windowIds));
      }
      await tx.delete(collectionWindows).where(inArray(collectionWindows.sessionId, sessionIds));
      await tx.delete(collectionMarkers).where(inArray(collectionMarkers.sessionId, sessionIds));
      await tx.delete(collectionRawObjects).where(inArray(collectionRawObjects.sessionId, sessionIds));
      await tx.delete(collectionSessions).where(inArray(collectionSessions.id, sessionIds));
    }
    await tx.update(journeys).set({ userId: null, acceptedAt: null }).where(eq(journeys.userId, auth.user.id));
    await tx.update(devices).set({ userId: null }).where(eq(devices.userId, auth.user.id));
    await tx.delete(userSessions).where(eq(userSessions.userId, auth.user.id));
    await tx.delete(users).where(eq(users.id, auth.user.id));
  });
  return c.json({ ok: true });
});

export { router as mobileAuthRouter };
