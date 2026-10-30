import { cors } from 'hono/cors';

/**
 * CORS origins that are permitted to call this API.
 *
 * Reads from CORS_ORIGINS (comma-separated), falling back to a safe
 * default that allows local Vite dev + production domains.
 */
function allowedOrigins(): string[] {
  const raw = process.env.CORS_ORIGINS;
  if (raw) return raw.split(',').map((o) => o.trim()).filter(Boolean);
  // Safe default: local dev only. In production always set CORS_ORIGINS.
  return ['http://localhost:5173', 'http://localhost:4173'];
}

export const corsMiddleware = cors({
  origin: (origin) => {
    if (!origin) return '*';
    const list = allowedOrigins();
    if (list.includes(origin)) return origin;
    // Allow local development (Vite, Expo Web, Metro dev origins)
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin;
    // Allow Expo Tunnel URLs
    if (/^https?:\/\/.*\.exp\.direct$/.test(origin)) return origin;
    return null;
  },
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400,
});
