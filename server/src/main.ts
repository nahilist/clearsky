import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { Expo } from 'expo-server-sdk';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import type { CustomRule, Lang } from '../../app/src/shared/types';
import { createSessionToken, hashPassword, hashToken, isValidEmail, normalizeEmail, verifyPassword } from './auth';
import { config } from './config';
import {
  Prefs,
  UserPlace,
  UserProfile,
  createSession,
  createUser,
  deleteSession,
  deviceCount,
  findUserByEmail,
  findUserBySession,
  listUserPlaces,
  listUserRules,
  migrate,
  ping,
  pool,
  removeDevice,
  removeUserPlace,
  replaceUserRules,
  saveDevice,
  updateProfile,
  upsertUserPlace,
} from './db';
import { isConnectionRefused, startDevPostgres } from './devDb';
import { cacheSize, geocodeCached, getAir, getForecast, stats } from './forecast';
import { startJobs } from './jobs';

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' }, trustProxy: config.trustProxy, bodyLimit: 16 * 1024, connectionTimeout: 15_000 });

await app.register(helmet, { global: true, crossOriginResourcePolicy: { policy: 'cross-origin' } });
app.addHook('onRequest', async (req, reply) => {
  reply.header('Access-Control-Allow-Origin', '*');
  reply.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  reply.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept');
  if (req.method === 'OPTIONS') return reply.code(204).send();
});
// Mobile carriers put thousands of users behind one IP (CGNAT), so per-IP limits are generous and
// cheap cached routes rely on the cache. Registrations are limited per push token instead.
await app.register(rateLimit, { max: config.rateLimitPerMin, timeWindow: '1 minute', allowList: (req) => req.url === '/healthz' || req.url === '/readyz' });

const finite = (min: number, max: number) => ({ type: 'number', minimum: min, maximum: max }) as const;

app.get('/healthz', async () => ({ ok: true }));
app.get('/readyz', async (_req, reply) => ((await ping()) ? { ok: true } : reply.code(503).send({ ok: false })));

app.get('/metrics', async (req, reply) => {
  if (process.env.METRICS_TOKEN && req.headers.authorization !== `Bearer ${process.env.METRICS_TOKEN}`) return reply.code(401).send({ error: 'unauthorized' });
  return { instance: process.env.HOSTNAME ?? 'local', devices: await deviceCount(), cacheCells: cacheSize(), ...stats, uptimeS: Math.round(process.uptime()), rssMb: Math.round(process.memoryUsage().rss / 1e6) };
});

app.get<{ Querystring: { lat: number; lon: number } }>(
  '/v1/forecast',
  { schema: { querystring: { type: 'object', required: ['lat', 'lon'], properties: { lat: finite(-90, 90), lon: finite(-180, 180) } } } },
  async (req, reply) => {
    try {
      const { forecast, stale } = await getForecast(req.query.lat, req.query.lon);
      // Let phones and any CDN in front reuse the response for 5 minutes, and serve stale for 10 more while revalidating.
      reply.header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
      if (stale) reply.header('X-ClearSky-Stale', '1');
      return forecast;
    } catch (e) {
      req.log.error({ err: String(e) }, 'forecast unavailable');
      return reply.code(503).header('Retry-After', '30').send({ error: 'forecast_unavailable' });
    }
  },
);

app.get<{ Querystring: { lat: number; lon: number } }>(
  '/v1/air',
  { schema: { querystring: { type: 'object', required: ['lat', 'lon'], properties: { lat: finite(-90, 90), lon: finite(-180, 180) } } } },
  async (req, reply) => {
    try {
      reply.header('Cache-Control', 'public, max-age=900, stale-while-revalidate=900');
      return await getAir(req.query.lat, req.query.lon);
    } catch {
      return reply.code(503).header('Retry-After', '30').send({ error: 'air_unavailable' });
    }
  },
);

app.get<{ Querystring: { q: string } }>(
  '/v1/geocode',
  { schema: { querystring: { type: 'object', required: ['q'], properties: { q: { type: 'string', minLength: 2, maxLength: 80 } } } }, config: { rateLimit: { max: 40, timeWindow: '1 minute' } } },
  async (req, reply) => {
    try {
      reply.header('Cache-Control', 'public, max-age=3600');
      return await geocodeCached(req.query.q);
    } catch {
      return reply.code(503).send({ error: 'geocode_unavailable' });
    }
  },
);

const prefsSchema = {
  type: 'object',
  required: ['severe', 'rainSoon', 'daily', 'quietOn', 'quietStart', 'quietEnd'],
  properties: {
    severe: { type: 'boolean' },
    rainSoon: { type: 'boolean' },
    daily: { type: 'boolean' },
    quietOn: { type: 'boolean' },
    quietStart: { type: 'integer', minimum: 0, maximum: 23 },
    quietEnd: { type: 'integer', minimum: 0, maximum: 23 },
    air: { type: 'boolean' },
    rules: {
      type: 'array',
      maxItems: 6,
      items: {
        type: 'object',
        required: ['id', 'kind', 'threshold', 'enabled'],
        additionalProperties: false,
        properties: { id: { type: 'string', maxLength: 24 }, kind: { enum: ['rain', 'heat', 'cold', 'wind', 'uv'] }, threshold: { type: 'number', minimum: -50, maximum: 200 }, enabled: { type: 'boolean' } },
      },
    },
    commute: {
      type: 'object',
      required: ['enabled', 'placeId', 'startHour', 'endHour', 'days'],
      additionalProperties: false,
      properties: {
        enabled: { type: 'boolean' },
        placeId: { type: ['string', 'null'], maxLength: 32 },
        startHour: { type: 'integer', minimum: 0, maximum: 23 },
        endHour: { type: 'integer', minimum: 1, maximum: 24 },
        days: { type: 'array', maxItems: 7, items: { type: 'integer', minimum: 0, maximum: 6 } },
      },
    },
  },
} as const;

type DeviceBody = {
  token: string;
  platform: 'ios' | 'android';
  tz: string;
  lang?: 'en' | 'hi';
  places: { lat: number; lon: number; name: string }[];
  prefs: Prefs;
  mutedUntil: number;
};

app.put<{ Body: DeviceBody }>(
  '/v1/devices',
  {
    schema: {
      body: {
        type: 'object',
        required: ['token', 'platform', 'tz', 'places', 'prefs'],
        additionalProperties: false,
        properties: {
          token: { type: 'string', maxLength: 100 },
          platform: { enum: ['ios', 'android'] },
          tz: { type: 'string', maxLength: 64 },
          lang: { enum: ['en', 'hi'] },
          mutedUntil: { type: 'number' },
          prefs: prefsSchema,
          places: {
            type: 'array',
            maxItems: 12,
            items: { type: 'object', required: ['lat', 'lon', 'name'], properties: { lat: finite(-90, 90), lon: finite(-180, 180), name: { type: 'string', maxLength: 80 } } },
          },
        },
      },
    },
    config: {
      rateLimit: {
        max: 20,
        timeWindow: '1 minute',
        hook: 'preHandler',
        keyGenerator: (req: { body?: unknown; ip: string }) => (req.body as { token?: string } | undefined)?.token ?? req.ip,
      },
    },
  },
  async (req, reply) => {
    if (!Expo.isExpoPushToken(req.body.token)) return reply.code(400).send({ error: 'invalid_token' });
    await saveDevice({ ...req.body, lang: req.body.lang ?? 'en', mutedUntil: req.body.mutedUntil ?? 0 });
    return reply.code(204).send();
  },
);

app.delete<{ Querystring: { token: string } }>(
  '/v1/devices',
  { schema: { querystring: { type: 'object', required: ['token'], properties: { token: { type: 'string', maxLength: 100 } } } } },
  async (req, reply) => {
    await removeDevice(req.query.token);
    return reply.code(204).send();
  },
);

const bearerToken = (req: FastifyRequest): string | null => {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return null;
  const tok = auth.slice(7).trim();
  return tok || null;
};

async function requireUser(req: FastifyRequest, reply: FastifyReply): Promise<UserProfile | null> {
  const tok = bearerToken(req);
  if (!tok) {
    void reply.code(401).send({ error: 'unauthorized', message: 'Authentication required.' });
    return null;
  }
  const user = await findUserBySession(hashToken(tok));
  if (!user) {
    void reply.code(401).send({ error: 'unauthorized', message: 'Session expired. Please sign in again.' });
    return null;
  }
  return user;
}

const ruleSchema = {
  type: 'object',
  required: ['id', 'kind', 'threshold', 'enabled'],
  additionalProperties: false,
  properties: {
    id: { type: 'string', maxLength: 24 },
    kind: { enum: ['rain', 'heat', 'cold', 'wind', 'uv'] },
    threshold: { type: 'number', minimum: -50, maximum: 200 },
    enabled: { type: 'boolean' },
  },
} as const;

type SignupBody = { email: string; password: string; lang?: Lang; isPro?: boolean; tempUnit?: 'C' | 'F'; windUnit?: 'kmh' | 'mph' };

app.post<{ Body: SignupBody }>(
  '/v1/auth/signup',
  {
    schema: {
      body: {
        type: 'object',
        required: ['email', 'password'],
        additionalProperties: false,
        properties: {
          email: { type: 'string', maxLength: 254 },
          password: { type: 'string', minLength: 6, maxLength: 128 },
          lang: { enum: ['en', 'hi'] },
          isPro: { type: 'boolean' },
          tempUnit: { enum: ['C', 'F'] },
          windUnit: { enum: ['kmh', 'mph'] },
        },
      },
    },
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
  },
  async (req, reply) => {
    const email = normalizeEmail(req.body.email);
    if (!isValidEmail(email)) return reply.code(400).send({ error: 'invalid_email', message: 'Please enter a valid email address.' });
    try {
      const user = await createUser({
        email,
        passwordHash: hashPassword(req.body.password),
        lang: req.body.lang,
        isPro: req.body.isPro,
        tempUnit: req.body.tempUnit,
        windUnit: req.body.windUnit,
      });
      const { token, tokenHash } = createSessionToken();
      await createSession(user.id, tokenHash);
      return reply.code(201).send({ token, user, places: [], rules: [] });
    } catch (err) {
      if ((err as { code?: string }).code === '23505') {
        return reply.code(409).send({ error: 'email_exists', message: 'An account with this email already exists.' });
      }
      throw err;
    }
  },
);

app.post<{ Body: { email: string; password: string } }>(
  '/v1/auth/login',
  {
    schema: {
      body: {
        type: 'object',
        required: ['email', 'password'],
        additionalProperties: false,
        properties: {
          email: { type: 'string', maxLength: 254 },
          password: { type: 'string', minLength: 1, maxLength: 128 },
        },
      },
    },
    config: { rateLimit: { max: 15, timeWindow: '1 minute' } },
  },
  async (req, reply) => {
    const email = normalizeEmail(req.body.email);
    const found = await findUserByEmail(email);
    if (!found || !verifyPassword(req.body.password, found.passwordHash)) {
      return reply.code(401).send({ error: 'invalid_credentials', message: 'Invalid email or password.' });
    }
    const { token, tokenHash } = createSessionToken();
    await createSession(found.id, tokenHash);
    const { passwordHash: _drop, ...user } = found;
    const [places, rules] = await Promise.all([listUserPlaces(user.id), listUserRules(user.id)]);
    return { token, user, places, rules };
  },
);

app.post('/v1/auth/logout', async (req, reply) => {
  const tok = bearerToken(req);
  if (tok) await deleteSession(hashToken(tok));
  return reply.code(204).send();
});

app.get('/v1/auth/me', async (req, reply) => {
  const user = await requireUser(req, reply);
  if (!user) return;
  const [places, rules] = await Promise.all([listUserPlaces(user.id), listUserRules(user.id)]);
  return { user, places, rules };
});

app.patch<{ Body: { lang?: Lang; isPro?: boolean; tempUnit?: 'C' | 'F'; windUnit?: 'kmh' | 'mph' } }>(
  '/v1/me/profile',
  {
    schema: {
      body: {
        type: 'object',
        additionalProperties: false,
        properties: {
          lang: { enum: ['en', 'hi'] },
          isPro: { type: 'boolean' },
          tempUnit: { enum: ['C', 'F'] },
          windUnit: { enum: ['kmh', 'mph'] },
        },
      },
    },
  },
  async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const updated = await updateProfile(user.id, req.body);
    return { user: updated ?? user };
  },
);

app.get('/v1/me/places', async (req, reply) => {
  const user = await requireUser(req, reply);
  if (!user) return;
  return { places: await listUserPlaces(user.id) };
});

app.put<{ Body: UserPlace }>(
  '/v1/me/places',
  {
    schema: {
      body: {
        type: 'object',
        required: ['id', 'name', 'lat', 'lon'],
        additionalProperties: false,
        properties: {
          id: { type: 'string', minLength: 1, maxLength: 64 },
          name: { type: 'string', minLength: 1, maxLength: 80 },
          sub: { type: ['string', 'null'], maxLength: 120 },
          lat: finite(-90, 90),
          lon: finite(-180, 180),
        },
      },
    },
  },
  async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    await upsertUserPlace(user.id, { ...req.body, sub: req.body.sub ?? undefined });
    return reply.code(204).send();
  },
);

app.delete<{ Params: { id: string } }>('/v1/me/places/:id', async (req, reply) => {
  const user = await requireUser(req, reply);
  if (!user) return;
  await removeUserPlace(user.id, req.params.id);
  return reply.code(204).send();
});

app.get('/v1/me/rules', async (req, reply) => {
  const user = await requireUser(req, reply);
  if (!user) return;
  return { rules: await listUserRules(user.id) };
});

app.put<{ Body: { rules: CustomRule[] } }>(
  '/v1/me/rules',
  {
    schema: {
      body: {
        type: 'object',
        required: ['rules'],
        additionalProperties: false,
        properties: {
          rules: { type: 'array', maxItems: 6, items: ruleSchema },
        },
      },
    },
  },
  async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    await replaceUserRules(user.id, req.body.rules);
    return reply.code(204).send();
  },
);

let stopDevDb: (() => Promise<void>) | undefined;
let stopJobs: (() => void) | undefined;

const shutdown = async (sig: string) => {
  app.log.info({ sig }, 'shutting down');
  stopJobs?.();
  await app.close();
  await pool.end();
  await stopDevDb?.();
  process.exit(0);
};
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('unhandledRejection', (e) => app.log.error({ err: String(e) }, 'unhandledRejection'));

try {
  await migrate();
} catch (err) {
  if (process.env.NODE_ENV !== 'production' && isConnectionRefused(err)) {
    app.log.warn({ err: String(err) }, 'PostgreSQL unreachable, starting local embedded-postgres fallback');
    stopDevDb = await startDevPostgres(config.databaseUrl, (msg, extra) => app.log.info(extra ?? {}, msg));
    await migrate();
  } else {
    throw err;
  }
}
stopJobs = config.jobsEnabled ? startJobs() : () => undefined;

await app.listen({ port: config.port, host: '0.0.0.0' });
