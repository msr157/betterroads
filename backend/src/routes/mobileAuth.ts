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
  emailOtps,
  userSessions,
  users,
} from '../db/schema.js';
import { createUserSession, hashToken, bearerToken, resolveUserSession } from '../lib/auth.js';
import { rateLimitMiddleware } from '../middleware/rateLimit.js';
import { log } from '../lib/logger.js';
import { sendEmailOtp } from '../lib/mailer.js';
import { isDisposableEmail } from '../lib/disposableEmail.js';
import { isPostgresUniqueViolation, toClientSafeError } from '../lib/postgresErrors.js';
import { verifyGoogleIdTokenJwks, type GoogleClaims } from '../lib/googleAuth.js';
import { hashInstallSecret, installSecretsMatch } from '../lib/deviceSecret.js';

const router = new Hono();
const GENDERS = ['male', 'female', 'non-binary', 'self-described', 'prefer-not-to-say'] as const;
const RESERVED_USERNAMES = new Set(['admin', 'api', 'betterroads', 'google', 'help', 'me', 'moderator', 'root', 'staff', 'support']);
const usernameSchema = z.string().trim().toLowerCase().min(3).max(24).regex(/^[a-z][a-z0-9_]*$/, 'Use 3-24 lowercase letters, numbers, or underscores, starting with a letter.').refine((value) => !RESERVED_USERNAMES.has(value), 'That username is reserved.');

type TokenVerifier = (idToken: string) => Promise<GoogleClaims>;

let tokenVerifier: TokenVerifier | null = null;

export function setGoogleTokenVerifierForTests(verifier: TokenVerifier | null): void {
  if (process.env.NODE_ENV === 'production') throw new Error('Test verifier is unavailable in production.');
  tokenVerifier = verifier;
}

export async function verifyGoogleIdToken(idToken: string): Promise<GoogleClaims> {
  if (tokenVerifier) return tokenVerifier(idToken);
  return verifyGoogleIdTokenJwks(idToken);
}

const ROAD_NOUNS = ['rider', 'scout', 'patrol', 'pilot', 'cruiser', 'navigator', 'ranger', 'rover', 'surveyor', 'captain'];
const ROAD_PREFIXES = ['road', 'route', 'nh', 'express', 'metro', 'asphalt', 'path', 'track'];

export function generateAlgorithmicUsername(): string {
  const prefix = ROAD_PREFIXES[randomInt(0, ROAD_PREFIXES.length)]!;
  const noun = ROAD_NOUNS[randomInt(0, ROAD_NOUNS.length)]!;
  const num = randomInt(10, 999);
  return `${prefix}_${noun}_${num}`;
}

/** Re-exported for unit tests covering Drizzle-wrapped unique violations. */
export { isPostgresUniqueViolation };

export function hashEmailOtp(email: string, otp: string): string {
  return createHash('sha256').update(`betterroads_email_otp_${email.trim().toLowerCase()}_${otp}`).digest('hex');
}

function newIdentity() {
  return { publicId: `br_${randomUUID().replaceAll('-', '')}`, username: generateAlgorithmicUsername() };
}

function authClientError(error: unknown, fallback: string): string {
  return toClientSafeError(error, fallback);
}

async function insertUser(
  values: { name: string; googleSubject?: string; email?: string; username?: string },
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
      }).returning();
      return { user, created: true };
    } catch (error) {
      if (!isPostgresUniqueViolation(error) || attempt === 4) throw error;
      // Identity fields regenerated each attempt. Subject/email collisions
      // mean another request already created the account — return that row.
      if (values.googleSubject) {
        const [existing] = await db.select().from(users).where(eq(users.googleSubject, values.googleSubject)).limit(1);
        if (existing) return { user: existing, created: false };
      }
      if (values.email) {
        const [existing] = await db.select().from(users).where(eq(users.email, values.email)).limit(1);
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
    phone: null as string | null,
    emailLinked: Boolean(user.email),
    googleLinked: Boolean(user.googleSubject),
    phoneLinked: false,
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
  installSecret: z.string().min(32).max(128).optional(),
  platform: z.enum(['android', 'ios']).default('android'),
  model: z.string().trim().max(120).nullable().optional(),
  appVersion: z.string().trim().max(40).nullable().optional(),
})), async (c) => {
  const value = c.req.valid('json');
  try {
    const [knownDevice] = await db.select().from(devices).where(eq(devices.deviceUuid, value.deviceUuid)).limit(1);
    const secretHash = value.installSecret
      ? hashInstallSecret(value.deviceUuid, value.installSecret)
      : null;

    // Once a device has an install secret hash, guest resume must present it.
    if (knownDevice?.installSecretHash) {
      if (!secretHash || !installSecretsMatch(knownDevice.installSecretHash, secretHash)) {
        return c.json({
          ok: false,
          error: 'This installation credential is invalid. Reinstall the app or sign in with Google / email.',
        }, 401);
      }
    }

    let user: typeof users.$inferSelect | undefined;
    if (knownDevice?.userId) {
      [user] = await db.select().from(users).where(eq(users.id, knownDevice.userId)).limit(1);
    }
    if (!user) {
      const minted = await insertUser({ name: 'BetterRoads contributor' });
      user = minted.user;
      log.info('AUTH_GUEST', `Minted new contributor identity for device ${value.deviceUuid}: user_id=${user.id}, username=${user.username}`);
      if (knownDevice) {
        await db.update(devices).set({
          userId: user.id,
          lastSeenAt: sql`now()`,
          model: value.model ?? knownDevice.model,
          appVersion: value.appVersion ?? knownDevice.appVersion,
          ...(secretHash && !knownDevice.installSecretHash ? { installSecretHash: secretHash } : {}),
        }).where(eq(devices.id, knownDevice.id));
      } else {
        await db.insert(devices).values({
          userId: user.id,
          deviceUuid: value.deviceUuid,
          platform: value.platform,
          model: value.model ?? null,
          appVersion: value.appVersion ?? null,
          installSecretHash: secretHash,
        });
      }
    } else {
      log.info('AUTH_GUEST', `Existing device ${value.deviceUuid} recognized: user_id=${user.id}, username=${user.username}`);
      if (secretHash && knownDevice && !knownDevice.installSecretHash) {
        await db.update(devices).set({ installSecretHash: secretHash, lastSeenAt: sql`now()` }).where(eq(devices.id, knownDevice.id));
      }
    }
    const session = await createUserSession(user.id, c.req.header('user-agent'));
    return c.json({ ok: true, ...session, user: publicUser(user) });
  } catch (error) {
    log.error('AUTH_GUEST', `Failed to enter BetterRoads for device ${value.deviceUuid}`, error);
    return c.json({ ok: false, error: authClientError(error, 'Could not enter BetterRoads. Please try again.') }, 500);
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
    return c.json({ ok: false, error: authClientError(error, 'Google sign-in failed. Please try again.') }, 401);
  }
});

router.post('/auth/email/send-otp', rateLimitMiddleware, zValidator('json', z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
})), async (c) => {
  try {
    const { email } = c.req.valid('json');
    if (isDisposableEmail(email)) {
      return c.json({
        ok: false,
        error: 'Please use a permanent email address. Temporary or disposable addresses are not allowed.',
      }, 400);
    }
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

    const exposeDevOtp =
      process.env.NODE_ENV !== 'production' && process.env.EXPOSE_DEV_OTP === 'true';

    return c.json({
      ok: true,
      message: 'Verification code sent to your email. Please check your inbox and spam/junk folder.',
      expiresInS: 600,
      ...(exposeDevOtp ? { devOtp: otp } : {}),
    });
  } catch (error) {
    log.error('EMAIL_OTP', 'Failed to generate/send verification code', error);
    return c.json({ ok: false, error: authClientError(error, 'Could not send verification email.') }, 400);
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
    return c.json({ ok: false, error: authClientError(error, 'Verification failed.') }, 400);
  }
});

// Phone / SMS / Firebase auth permanently removed — explicit 404 (not 410 stubs).
for (const path of [
  '/auth/firebase-phone',
  '/auth/phone/send-otp',
  '/auth/phone/verify-otp',
  '/auth/phone/link',
] as const) {
  router.all(path, (c) => c.json({ ok: false, error: 'Not found.' }, 404));
}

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
    return c.json({ ok: false, error: authClientError(error, 'Could not link email.') }, 400);
  }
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
    log.error('AUTH_GOOGLE_LINK', 'Could not link Google account', error);
    return c.json({ ok: false, error: authClientError(error, 'Could not link Google.') }, 401);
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
    if (isPostgresUniqueViolation(error)) return c.json({ ok: false, error: 'That username is already taken.' }, 409);
    log.error('PROFILE_UPDATE', 'Failed to update profile', error);
    return c.json({ ok: false, error: authClientError(error, 'Could not update profile.') }, 500);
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
