import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';
import { db } from './db/client';
import { ensureDbReady, getDbReadinessSnapshot, startDbWarmup } from './db/readiness';
import { ApiError, ServiceUnavailableError } from './errors';
import { formatDbReadinessFailureLog } from './readiness-log';
import { createDuelsRouter } from './routes/duels';
import { createTopicsRouter } from './routes/topics';
import { createVotesRouter } from './routes/votes';

// Read version: prefer APP_VERSION env var (set by Docker build arg),
// fall back to root package.json for local dev, degrade to "unknown".
let appVersion = 'unknown';
const envVersion = process.env.APP_VERSION;
if (typeof envVersion === 'string' && /^\d+\.\d+$/.test(envVersion)) {
  appVersion = envVersion;
} else {
  try {
    const pkgText = await Bun.file(new URL('../../../package.json', import.meta.url)).text();
    const pkg = JSON.parse(pkgText) as { version?: unknown };
    if (typeof pkg.version === 'string' && /^\d+\.\d+$/.test(pkg.version)) {
      appVersion = pkg.version;
    }
  } catch {
    // version stays 'unknown' — root package.json not available in this environment
  }
}

const app = new Hono();
const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=(), usb=()';

// Basic in-memory rate limiting setup
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 100;

// Cleanup interval to prevent memory leaks
setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of rateLimitMap.entries()) {
    if (now > record.resetTime) {
      rateLimitMap.delete(ip);
    }
  }
}, RATE_LIMIT_WINDOW_MS).unref?.();

app.use('*', logger());
app.use('*', secureHeaders());
app.use('*', async (c, next) => {
  // Keep this policy limited to broadly supported directives.
  c.header('Permissions-Policy', PERMISSIONS_POLICY);

  // Rate limiting middleware
  // We prioritize x-real-ip if set by a trusted proxy.
  // Otherwise, we take the *last* IP in x-forwarded-for, which is typically
  // the one appended by the immediate reverse proxy, preventing client spoofing.
  const forwardedFor = c.req.header('x-forwarded-for');
  const ip =
    c.req.header('x-real-ip') ||
    (forwardedFor ? forwardedFor.split(',').pop()?.trim() : 'unknown') ||
    'unknown';

  if (ip !== 'unknown') {
    const now = Date.now();
    let record = rateLimitMap.get(ip);

    if (!record || now > record.resetTime) {
      record = { count: 0, resetTime: now + RATE_LIMIT_WINDOW_MS };
      rateLimitMap.set(ip, record);
    }

    record.count++;

    if (record.count > MAX_REQUESTS_PER_WINDOW) {
      return c.json(
        { error: 'Too many requests, please try again later.', code: 'RATE_LIMIT_EXCEEDED' },
        429,
      );
    }
  }

  await next();
});
app.use(
  '*',
  cors({
    origin: [
      'http://localhost:3000',
      'http://localhost:3001',
      ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : []),
    ],
    allowMethods: ['GET', 'POST', 'OPTIONS'],
    allowHeaders: ['Content-Type'],
  }),
);

startDbWarmup().catch(() => {
  const snapshot = getDbReadinessSnapshot();
  console.error(formatDbReadinessFailureLog('bootstrap', snapshot));
});

app.get('/health', (c) => c.json({ status: 'ok', version: appVersion }));

app.get('/ready', async (c) => {
  try {
    await ensureDbReady();
    return c.json({ status: 'ok', ready: true });
  } catch {
    const snapshot = getDbReadinessSnapshot();
    console.error(formatDbReadinessFailureLog('check', snapshot));
    return c.json(
      {
        status: 'degraded',
        ready: false,
        code: 'SERVICE_UNAVAILABLE',
        reason: snapshot.status,
        error: 'Database is not ready',
      },
      503,
    );
  }
});

app.use('/api/v1/*', async (c, next) => {
  if (c.req.method === 'OPTIONS') {
    return next();
  }

  try {
    await ensureDbReady();
  } catch {
    const snapshot = getDbReadinessSnapshot();
    console.error(formatDbReadinessFailureLog('middleware', snapshot));
    throw new ServiceUnavailableError('Database is not ready');
  }

  await next();
});

app.route('/api/v1/duels', createDuelsRouter(db));
app.route('/api/v1/topics', createTopicsRouter(db));
app.route('/api/v1/votes', createVotesRouter(db));

// Global error handler — catches ApiError subclasses thrown inside route handlers
// and formats them as stable { error, code } JSON payloads.
app.onError((err, c) => {
  if (err instanceof ApiError) {
    return c.json({ error: err.message, code: err.code }, err.statusCode as 400 | 404 | 500 | 503);
  }
  console.error('Unhandled error:', err);
  return c.json({ error: 'Internal server error', code: 'INTERNAL_ERROR' }, 500);
});

const port = Number(process.env.PORT ?? 4000);
console.log(`Sanctuary API running on http://localhost:${port}`);

export default {
  port,
  fetch: app.fetch,
};
