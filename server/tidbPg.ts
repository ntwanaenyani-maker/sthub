import fs from 'node:fs';
import pg from 'pg';
import type { RoleKey } from '../src/types/steamhub.ts';
import type { FramePolicy, ServerHubAppEntry } from './hubRegistry.ts';

export type TiDbPgRegion = 'Gauteng North' | 'Limpopo' | 'Western Cape' | 'KwaZulu-Natal';

export interface TiDbPgUserRecord {
  uid: string;
  username: string;
  displayName: string;
  nickname?: string;
  email: string;
  passwordHash: string;
  role: RoleKey;
  region: TiDbPgRegion;
  status: 'active' | 'disabled';
  createdAt: string;
}

export interface TiDbPgConfig {
  configured: boolean;
  host?: string;
  port: number;
  user?: string;
  password?: string;
  database: string;
  connectionString?: string;
  caPath?: string;
}

const VALID_ROLES = new Set<RoleKey>([
  'super_admin',
  'admin',
  'regional_manager',
  'teacher',
  'learner',
  'parent',
  'billing_officer',
]);

const VALID_REGIONS = new Set<TiDbPgRegion>([
  'Gauteng North',
  'Limpopo',
  'Western Cape',
  'KwaZulu-Natal',
]);

export function resolveTiDbPgConfig(env: NodeJS.ProcessEnv = process.env): TiDbPgConfig {
  const connectionString = (env.TIDB_DATABASE_URL || env.DATABASE_URL || '').trim();
  const host = (env.TIDB_PG_HOST || '').trim();
  const portRaw = Number(env.TIDB_PG_PORT || 5432);
  const port = Number.isFinite(portRaw) && portRaw > 0 && portRaw <= 65535 ? portRaw : 5432;
  const user = (env.TIDB_PG_USER || '').trim();
  const password = env.TIDB_PG_PASSWORD || '';
  const database = (env.TIDB_PG_DATABASE || 'postgres').trim() || 'postgres';
  const caPath = (env.TIDB_PG_CA_PATH || '').trim() || undefined;

  if (connectionString) {
    return {
      configured: true,
      connectionString,
      port,
      database,
      caPath,
    };
  }

  const configured = Boolean(host && user && password);
  return {
    configured,
    host: host || undefined,
    port,
    user: user || undefined,
    password: password || undefined,
    database,
    caPath,
  };
}

export function buildPgPoolOptions(cfg: TiDbPgConfig): pg.PoolConfig {
  let caFile: string | undefined = cfg.caPath && fs.existsSync(cfg.caPath) ? cfg.caPath : undefined;
  let sanitizedConnectionString = cfg.connectionString;

  if (cfg.connectionString) {
    try {
      const parsed = new URL(cfg.connectionString);
      const urlRootCert = parsed.searchParams.get('sslrootcert');
      if (urlRootCert) {
        if (!caFile && fs.existsSync(urlRootCert)) {
          caFile = urlRootCert;
        }
        parsed.searchParams.delete('sslrootcert');
      }
      if (parsed.searchParams.has('sslmode')) {
        parsed.searchParams.delete('sslmode');
      }
      sanitizedConnectionString = parsed.toString();
    } catch {
      sanitizedConnectionString = cfg.connectionString;
    }
  }

  const ssl: pg.PoolConfig['ssl'] = caFile
    ? {
        rejectUnauthorized: true,
        ca: fs.readFileSync(caFile, 'utf8'),
      }
    : { rejectUnauthorized: true };

  const base: pg.PoolConfig = {
    ssl,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  };

  if (sanitizedConnectionString) {
    return { ...base, connectionString: sanitizedConnectionString };
  }

  return {
    ...base,
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
  };
}

export function mapUserRow(row: Record<string, unknown>): TiDbPgUserRecord {
  const roleCandidate = String(row.role || 'learner') as RoleKey;
  const regionCandidate = String(row.region || 'Gauteng North') as TiDbPgRegion;
  const statusCandidate = String(row.status || 'active');
  const createdRaw = row.created_at;
  const createdAt =
    createdRaw instanceof Date
      ? createdRaw.toISOString()
      : typeof createdRaw === 'string' && createdRaw
        ? createdRaw
        : new Date().toISOString();

  return {
    uid: String(row.uid),
    username: String(row.username).toLowerCase(),
    displayName: String(row.display_name),
    ...(typeof row.nickname === 'string' && row.nickname ? { nickname: row.nickname } : {}),
    email: String(row.email).toLowerCase(),
    passwordHash: String(row.password_hash),
    role: VALID_ROLES.has(roleCandidate) ? roleCandidate : 'learner',
    region: VALID_REGIONS.has(regionCandidate) ? regionCandidate : 'Gauteng North',
    status: statusCandidate === 'disabled' ? 'disabled' : 'active',
    createdAt,
  };
}

let pool: pg.Pool | null = null;
let ready = false;
let lastError: string | null = null;

export function isTiDbPgReady(): boolean {
  return Boolean(pool && ready);
}

export function getTiDbPgError(): string | null {
  return lastError;
}

export async function initTiDbPg(
  seedUsers: TiDbPgUserRecord[],
  seedHubApps: ServerHubAppEntry[],
  env: NodeJS.ProcessEnv = process.env
): Promise<{ connected: boolean; database?: string; version?: string; error?: string }> {
  const cfg = resolveTiDbPgConfig(env);
  if (!cfg.configured) {
    ready = false;
    lastError = null;
    return { connected: false };
  }

  try {
    const nextPool = new pg.Pool(buildPgPoolOptions(cfg));
    nextPool.on('error', (err) => {
      lastError = err.message;
    });

    const probe = await nextPool.query('SELECT version() AS version, current_database() AS db');

    await nextPool.query(`
      CREATE TABLE IF NOT EXISTS steamhub_users (
        uid TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        display_name TEXT NOT NULL,
        nickname TEXT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL,
        region TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await nextPool.query(`ALTER TABLE steamhub_users ADD COLUMN IF NOT EXISTS nickname TEXT`).catch(() => undefined);

    await nextPool.query(`
      CREATE TABLE IF NOT EXISTS steamhub_revoked_users (
        uid TEXT PRIMARY KEY,
        revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await nextPool.query(`
      CREATE TABLE IF NOT EXISTS steamhub_hub_apps (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        url TEXT NOT NULL,
        embed_url TEXT,
        frame_policy TEXT NOT NULL DEFAULT 'direct',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    for (const u of seedUsers) {
      await nextPool.query(
        `INSERT INTO steamhub_users (uid, username, display_name, email, password_hash, role, region, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (username) DO NOTHING`,
        [u.uid, u.username, u.displayName, u.email, u.passwordHash, u.role, u.region, u.status, u.createdAt]
      );
    }

    for (const app of seedHubApps) {
      await nextPool.query(
        `INSERT INTO steamhub_hub_apps (id, name, url, embed_url, frame_policy)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO NOTHING`,
        [app.id, app.name, app.url, app.embedUrl ?? null, app.framePolicy]
      );
    }

    pool = nextPool;
    ready = true;
    lastError = null;

    const row = probe.rows[0] as { version?: string; db?: string } | undefined;
    return {
      connected: true,
      database: row?.db,
      version: row?.version,
    };
  } catch (err) {
    ready = false;
    lastError = err instanceof Error ? err.message : 'Unable to connect to TiDB Cloud PostgreSQL.';
    if (pool) {
      await pool.end().catch(() => undefined);
      pool = null;
    }
    return { connected: false, error: lastError };
  }
}

export async function closeTiDbPg(): Promise<void> {
  ready = false;
  if (pool) {
    const closing = pool;
    pool = null;
    await closing.end().catch(() => undefined);
  }
}

export async function pingTiDbPg(): Promise<{ ok: boolean; database?: string; userCount?: number }> {
  if (!pool || !ready) return { ok: false };
  try {
    const result = await pool.query(
      'SELECT current_database() AS db, (SELECT COUNT(*)::int FROM steamhub_users) AS user_count'
    );
    const row = result.rows[0] as { db?: string; user_count?: number } | undefined;
    return { ok: true, database: row?.db, userCount: row?.user_count ?? 0 };
  } catch (err) {
    lastError = err instanceof Error ? err.message : 'Ping failed';
    return { ok: false };
  }
}

export async function pgFindUserByIdentifier(identifier: string): Promise<TiDbPgUserRecord | null> {
  if (!pool || !ready) return null;
  const norm = identifier.trim().toLowerCase();
  const result = await pool.query(
    `SELECT uid, username, display_name, nickname, email, password_hash, role, region, status, created_at
     FROM steamhub_users
     WHERE LOWER(username) = $1 OR LOWER(email) = $1
     LIMIT 1`,
    [norm]
  );
  if (!result.rows[0]) return null;
  return mapUserRow(result.rows[0] as Record<string, unknown>);
}

export async function pgListUsers(): Promise<TiDbPgUserRecord[]> {
  if (!pool || !ready) return [];
  const result = await pool.query(
    `SELECT uid, username, display_name, nickname, email, password_hash, role, region, status, created_at
     FROM steamhub_users
     ORDER BY created_at ASC`
  );
  return result.rows.map((r) => mapUserRow(r as Record<string, unknown>));
}

export async function pgInsertUser(user: TiDbPgUserRecord): Promise<TiDbPgUserRecord> {
  if (!pool || !ready) throw new Error('TiDB PostgreSQL pool not initialized.');
  const result = await pool.query(
    `INSERT INTO steamhub_users (uid, username, display_name, nickname, email, password_hash, role, region, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING uid, username, display_name, nickname, email, password_hash, role, region, status, created_at`,
    [
      user.uid,
      user.username.toLowerCase(),
      user.displayName,
      user.nickname ?? null,
      user.email.toLowerCase(),
      user.passwordHash,
      user.role,
      user.region,
      user.status,
      user.createdAt,
    ]
  );
  return mapUserRow(result.rows[0] as Record<string, unknown>);
}

export async function pgUpdateUserPassword(uid: string, passwordHash: string): Promise<boolean> {
  if (!pool || !ready) return false;
  const result = await pool.query(
    `UPDATE steamhub_users
     SET password_hash = $2
     WHERE uid = $1`,
    [uid, passwordHash]
  );
  return (result.rowCount ?? 0) > 0;
}

export async function pgUpdateUserProfile(
  uid: string,
  updates: { nickname?: string | null; region?: TiDbPgRegion }
): Promise<TiDbPgUserRecord | null> {
  if (!pool || !ready) return null;
  const result = await pool.query(
    `UPDATE steamhub_users
     SET nickname = COALESCE($2, nickname),
         region = COALESCE($3, region)
     WHERE uid = $1
     RETURNING uid, username, display_name, nickname, email, password_hash, role, region, status, created_at`,
    [uid, updates.nickname ?? null, updates.region ?? null]
  );
  if (!result.rows[0]) return null;
  return mapUserRow(result.rows[0] as Record<string, unknown>);
}

export async function pgUpdateUserStatus(
  uid: string,
  status: 'active' | 'disabled'
): Promise<TiDbPgUserRecord | null> {
  if (!pool || !ready) return null;
  const result = await pool.query(
    `UPDATE steamhub_users
     SET status = $2
     WHERE uid = $1
     RETURNING uid, username, display_name, nickname, email, password_hash, role, region, status, created_at`,
    [uid, status]
  );
  if (!result.rows[0]) return null;

  if (status === 'disabled') {
    await pool.query(
      `INSERT INTO steamhub_revoked_users (uid) VALUES ($1) ON CONFLICT (uid) DO NOTHING`,
      [uid]
    );
  } else {
    await pool.query(`DELETE FROM steamhub_revoked_users WHERE uid = $1`, [uid]);
  }
  return mapUserRow(result.rows[0] as Record<string, unknown>);
}

export async function pgIsUserRevoked(uid: string): Promise<boolean> {
  if (!pool || !ready) return false;
  const result = await pool.query(`SELECT 1 FROM steamhub_revoked_users WHERE uid = $1 LIMIT 1`, [uid]);
  return Boolean(result.rows[0]);
}

export async function pgUpsertHubApp(entry: ServerHubAppEntry): Promise<void> {
  if (!pool || !ready) return;
  await pool.query(
    `INSERT INTO steamhub_hub_apps (id, name, url, embed_url, frame_policy, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW())
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name,
       url = EXCLUDED.url,
       embed_url = EXCLUDED.embed_url,
       frame_policy = EXCLUDED.frame_policy,
       updated_at = NOW()`,
    [entry.id, entry.name, entry.url, entry.embedUrl ?? null, entry.framePolicy]
  );
}

export async function pgDeleteHubApp(appId: string): Promise<void> {
  if (!pool || !ready) return;
  await pool.query(`DELETE FROM steamhub_hub_apps WHERE id = $1`, [appId]);
}

export async function pgListHubApps(): Promise<ServerHubAppEntry[]> {
  if (!pool || !ready) return [];
  const result = await pool.query(
    `SELECT id, name, url, embed_url, frame_policy FROM steamhub_hub_apps ORDER BY id ASC`
  );
  return result.rows.map((r) => {
    const row = r as Record<string, unknown>;
    const policy = String(row.frame_policy || 'direct') as FramePolicy;
    return {
      id: String(row.id),
      name: String(row.name),
      url: String(row.url),
      embedUrl: row.embed_url ? String(row.embed_url) : undefined,
      framePolicy: policy === 'restricted' || policy === 'builtin' ? policy : 'direct',
    };
  });
}
