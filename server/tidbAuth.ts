import crypto from 'node:crypto';
import type { RoleKey } from '../src/types/steamhub.ts';

export interface TiDbConfig {
  baseUrl: string;
  publicKey: string;
  privateKey: string;
  configured: boolean;
}

export function getTiDbConfig(): TiDbConfig {
  const baseUrl = (process.env.TIDB_DATA_SERVICE_BASE_URL || '').trim().replace(/\/+$/, '');
  const publicKey = (process.env.TIDB_API_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.TIDB_API_PRIVATE_KEY || '').trim();
  return {
    baseUrl,
    publicKey,
    privateKey,
    configured: Boolean(baseUrl && publicKey && privateKey),
  };
}

function md5(value: string): string {
  return crypto.createHash('md5').update(value).digest('hex');
}

function parseDigestChallenge(header: string): Record<string, string> {
  const result: Record<string, string> = {};
  const stripped = header.replace(/^Digest\s+/i, '');
  const regex = /(\w+)=(?:"([^"]+)"|([^,\s]+))/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(stripped)) !== null) {
    result[match[1]] = match[2] ?? match[3] ?? '';
  }
  return result;
}

function buildDigestHeader(
  method: string,
  uri: string,
  publicKey: string,
  privateKey: string,
  challenge: Record<string, string>
): string {
  const realm = challenge.realm || '';
  const nonce = challenge.nonce || '';
  const qop = (challenge.qop || '').split(',')[0]?.trim();
  const opaque = challenge.opaque;
  const nc = '00000001';
  const cnonce = crypto.randomBytes(8).toString('hex');

  const ha1 = md5(`${publicKey}:${realm}:${privateKey}`);
  const ha2 = md5(`${method.toUpperCase()}:${uri}`);
  const response = qop
    ? md5(`${ha1}:${nonce}:${nc}:${cnonce}:${qop}:${ha2}`)
    : md5(`${ha1}:${nonce}:${ha2}`);

  const parts = [
    `username="${publicKey}"`,
    `realm="${realm}"`,
    `nonce="${nonce}"`,
    `uri="${uri}"`,
    `response="${response}"`,
  ];
  if (qop) {
    parts.push(`qop=${qop}`, `nc=${nc}`, `cnonce="${cnonce}"`);
  }
  if (opaque) {
    parts.push(`opaque="${opaque}"`);
  }
  return `Digest ${parts.join(', ')}`;
}

/**
 * Performs an HTTP Digest authenticated request to a configured TiDB Cloud
 * Data Service HTTPS endpoint. Never exposes credentials to the browser.
 */
export async function tidbDigestFetch(
  path: string,
  options: { method?: string; body?: unknown } = {}
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const cfg = getTiDbConfig();
  if (!cfg.configured) {
    return { ok: false, status: 503, data: { error: 'TiDB Cloud endpoint not configured.' } };
  }

  const safePath = path.startsWith('/') ? path : `/${path}`;
  const fullUrl = new URL(`${cfg.baseUrl}${safePath}`);
  const method = (options.method || 'GET').toUpperCase();
  const serialized = options.body !== undefined ? JSON.stringify(options.body) : undefined;
  const uri = `${fullUrl.pathname}${fullUrl.search}`;

  const firstResp = await fetch(fullUrl.toString(), {
    method,
    headers: serialized ? { 'Content-Type': 'application/json' } : undefined,
    body: serialized,
    signal: AbortSignal.timeout(8000),
  });

  if (firstResp.status !== 401) {
    const data = await firstResp.json().catch(() => null);
    return { ok: firstResp.ok, status: firstResp.status, data };
  }

  const wwwAuth = firstResp.headers.get('www-authenticate') || '';
  if (!/^Digest\s+/i.test(wwwAuth)) {
    return { ok: false, status: 401, data: { error: 'TiDB Cloud did not return Digest challenge.' } };
  }

  const challenge = parseDigestChallenge(wwwAuth);
  const authHeader = buildDigestHeader(method, uri, cfg.publicKey, cfg.privateKey, challenge);

  const secondResp = await fetch(fullUrl.toString(), {
    method,
    headers: {
      Authorization: authHeader,
      ...(serialized ? { 'Content-Type': 'application/json' } : {}),
    },
    body: serialized,
    signal: AbortSignal.timeout(8000),
  });

  const data = await secondResp.json().catch(() => null);
  return { ok: secondResp.ok, status: secondResp.status, data };
}

// Scrypt password hashing using Node built-in crypto (no native addons)
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

// Ephemeral fallback secret for local dev when SESSION_SECRET isn't configured
const DEV_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  return envSecret.length >= 16 ? envSecret : DEV_FALLBACK_SECRET;
}

export interface SignedSessionPayload {
  uid: string;
  username: string;
  displayName: string;
  email: string;
  role: RoleKey;
  region: 'Gauteng North' | 'Limpopo' | 'Western Cape' | 'KwaZulu-Natal';
  exp: number;
}

export function signSessionToken(payload: Omit<SignedSessionPayload, 'exp'>): string {
  const full: SignedSessionPayload = {
    uid: payload.uid,
    username: payload.username,
    displayName: payload.displayName,
    email: payload.email,
    role: payload.role,
    region: payload.region,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const body = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SignedSessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(body)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SignedSessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const key = part.slice(0, eq).trim();
    const val = decodeURIComponent(part.slice(eq + 1).trim());
    out[key] = val;
  }
  return out;
}
