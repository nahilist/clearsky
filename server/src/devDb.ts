import { existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function isConnectionRefused(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; errors?: unknown[] };
  if (e.code === 'ECONNREFUSED') return true;
  if (Array.isArray(e.errors)) return e.errors.some(isConnectionRefused);
  return false;
}

/**
 * Starts a persistent local embedded-postgres instance for local development when no
 * PostgreSQL daemon is running on a loopback DATABASE_URL. Never used in production.
 */
export async function startDevPostgres(databaseUrl: string, onLog: (msg: string, extra?: object) => void): Promise<() => Promise<void>> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Embedded PostgreSQL fallback is disabled in production');
  }
  const u = new URL(databaseUrl);
  if (!LOCAL_HOSTS.has(u.hostname)) {
    throw new Error(`Refusing embedded PostgreSQL fallback for non-local host: ${u.hostname}`);
  }
  const port = Number(u.port || 5432);
  const user = decodeURIComponent(u.username || 'clearsky');
  const password = decodeURIComponent(u.password || 'clearsky');
  const dbName = decodeURIComponent(u.pathname.replace(/^\//, '') || 'clearsky');
  const databaseDir = fileURLToPath(new URL('../.pgdata', import.meta.url));

  const { default: EmbeddedPostgres } = await import('embedded-postgres');
  const pgServer = new EmbeddedPostgres({
    databaseDir,
    user,
    password,
    port,
    persistent: true,
    onLog: () => undefined,
    onError: (e) => onLog('embedded-postgres client error', { err: String(e) }),
  });

  if (!existsSync(join(databaseDir, 'PG_VERSION'))) {
    onLog('initializing local embedded-postgres cluster', { databaseDir, port });
    await pgServer.initialise();
  }

  // Safe to remove a stale PID file because migrate() just failed with ECONNREFUSED on this port.
  const pidFile = join(databaseDir, 'postmaster.pid');
  if (existsSync(pidFile)) {
    try {
      unlinkSync(pidFile);
    } catch {
      // Ignore if locked or already removed.
    }
  }

  await pgServer.start();
  const client = pgServer.getPgClient('postgres', '127.0.0.1');
  try {
    await client.connect();
    const res = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (res.rowCount === 0) {
      await pgServer.createDatabase(dbName);
    }
  } finally {
    await client.end().catch(() => undefined);
  }

  onLog('local embedded-postgres ready', { port, dbName });
  return () => pgServer.stop();
}
