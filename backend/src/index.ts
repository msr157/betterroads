import 'dotenv/config';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';
import { corsMiddleware } from './middleware/cors.js';
import { globalApiRateLimitMiddleware } from './middleware/rateLimit.js';
import { waitlistRouter } from './routes/waitlist.js';
import { travelDataRouter } from './routes/traveldata.js';
import { publicRoadsRouter } from './routes/publicRoads.js';
import { referencePublicRouter } from './routes/referencePublic.js';
import { adminRouter } from './routes/admin.js';
import { mobileAuthRouter } from './routes/mobileAuth.js';
import { collectionRouter } from './routes/collection.js';
import { bootstrapAdministrator } from './lib/auth.js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { db } from './db/index.js';
import { log } from './lib/logger.js';
import { getConfiguredProviders } from './lib/smsGateway.js';

// ─── App ─────────────────────────────────────────────────────────────────────

const app = new Hono();
const release = 'device-identity-v2';

// ─── Global middleware ────────────────────────────────────────────────────────

// Structured request logging to both console and persistent log files
app.use('*', async (c, next) => {
  const start = Date.now();
  await next();
  const ms = Date.now() - start;
  const status = c.res.status;
  const path = c.req.path;
  const method = c.req.method;

  // Don't pollute file logs with high-frequency internal docker healthchecks
  if (path === '/health') return;

  if (status >= 500) {
    log.error('HTTP', `${method} ${path} -> ${status} (${ms}ms)`);
  } else if (status >= 400) {
    log.warn('HTTP', `${method} ${path} -> ${status} (${ms}ms)`);
  } else {
    log.info('HTTP', `${method} ${path} -> ${status} (${ms}ms)`);
  }
});

// Security headers (X-Content-Type-Options, X-Frame-Options, etc.).
app.use('*', secureHeaders());

// CORS — configured via CORS_ORIGINS env var.
app.use('*', corsMiddleware);

// Global Rate Limiting for all API endpoints (spam protection)
app.use('/api/*', globalApiRateLimitMiddleware);
app.use('/user/*', globalApiRateLimitMiddleware);

let startupError: string | null = null;
app.use('/api/*', async (c, next) => {
  if (startupError && c.req.path !== '/api/health') {
    return c.json({ ok: false, error: 'API starting up or migration failed. Retry shortly.' }, 503);
  }
  await next();
});

// ─── Routes ───────────────────────────────────────────────────────────────────

/** Internal /health is used by Docker healthcheck, /api/health is used for debugging */
app.get('/health', (c) => {
  return c.json({ ok: true, service: 'betterroads-api', release });
});
app.get('/api/health', (c) => {
  return c.json({ ok: true, service: 'betterroads-api', release });
});

/** Waitlist endpoints under /api/waitlist */
app.route('/api/waitlist', waitlistRouter);

/**
 * Mobile ingestion — POST /user/mobile/traveldata (spec path) with an
 * /api-prefixed alias so it also works through the Traefik /api route.
 */
app.route('/user/mobile', travelDataRouter);
app.route('/api/user/mobile', travelDataRouter);
app.route('/user/mobile', collectionRouter);
app.route('/api/user/mobile', collectionRouter);
app.route('/api/mobile', mobileAuthRouter);

/** Public map + timeline read API */
app.route('/api/public', publicRoadsRouter);
app.route('/api/public/reference', referencePublicRouter);

/** Internal admin API (bearer-token protected, see routes/admin.ts) */
app.route('/api/admin', adminRouter);

// ─── 404 fallback ─────────────────────────────────────────────────────────────

app.notFound((c) => c.json({ ok: false, error: 'Not found.' }, 404));

// ─── Error handler ────────────────────────────────────────────────────────────

app.onError((err, c) => {
  log.error('UNHANDLED', `Unhandled exception on ${c.req.method} ${c.req.path}`, err);
  return c.json({ ok: false, error: 'Internal server error.' }, 500);
});

// ─── Server ───────────────────────────────────────────────────────────────────

async function start() {
  log.info('STARTUP', 'Running database migrations...');
  await migrate(db, {
    migrationsFolder: './migrations',
    migrationsSchema: 'public',
    migrationsTable: 'betterroads_drizzle_migrations',
  });
  log.info('STARTUP', 'Migrations completed successfully.');
  await bootstrapAdministrator();

  const smsGateways = getConfiguredProviders();
  if (smsGateways.length > 0) {
    log.info('STARTUP', `Active SMS gateways configured: [${smsGateways.join(', ')}]`);
  } else {
    log.warn('STARTUP', 'No SMS gateways configured in environment! (FAST2SMS_API_KEY, TWOFACTOR_API_KEY, TWILIO_ACCOUNT_SID, MSG91_AUTH_KEY, etc.)');
  }
}

const port = parseInt(process.env.PORT ?? '3000', 10);

function listen() {
  serve({ fetch: app.fetch, port, hostname: '0.0.0.0' }, (info) => {
    log.info('SERVER', `betterroads-api listening on http://${info.address}:${info.port} (release: ${release})`);
  });
}

start()
  .then(() => listen())
  .catch((err) => {
    log.error('STARTUP', 'Backend startup failed:', err);
    startupError = err instanceof Error ? err.stack || err.message : String(err);
    if (process.env.NODE_ENV === 'production') {
      log.error('STARTUP', 'Refusing to serve API traffic after startup failure in production.');
      process.exit(1);
    }
    listen();
  });

export default app;
