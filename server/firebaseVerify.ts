import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { RoleKey } from '../src/types/steamhub.ts';

const CONFIG_PATH = path.resolve(process.cwd(), 'firebase-applet-config.json');
const CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const BOOTSTRAP_ADMIN_EMAIL = 'ntwanaenyani@gmail.com';

let cachedProjectId: string | null = null;
function getFirebaseProjectId(): string {
  if (cachedProjectId) return cachedProjectId;
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    cachedProjectId = (parsed.projectId || 'temporal-math-w4dh4').trim();
  } catch {
    cachedProjectId = 'temporal-math-w4dh4';
  }
  return cachedProjectId;
}

let certsCache: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGoogleCerts(): Promise<Record<string, string>> {
  if (certsCache && Date.now() < certsCache.expiresAt) {
    return certsCache.certs;
  }
  const resp = await fetch(CERTS_URL);
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase verification certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cc);
  const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  certsCache = {
    certs,
    expiresAt: Date.now() + Math.max(60_000, maxAgeMs),
  };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const norm = segment.replace(/-/g, '+').replace(/_/g, '/');
    const pad = norm.length % 4 === 0 ? norm : norm + '='.repeat(4 - (norm.length % 4));
    return JSON.parse(Buffer.from(pad, 'base64').toString('utf8')) as T;
  } catch {
    return null;
  }
}

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  role: RoleKey;
}

export async function verifyFirebaseIdToken(
  token: string | undefined,
  resolveRoleByEmail?: (email: string) => RoleKey | undefined
): Promise<VerifiedFirebaseUser | null> {
  if (!token || token.split('.').length !== 3) return null;
  const [headerSeg, payloadSeg, sigSeg] = token.split('.');
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerSeg);
  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
  }>(payloadSeg);

  if (!header || !payload || header.alg !== 'RS256' || !header.kid) return null;

  const projectId = getFirebaseProjectId();
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== projectId ||
    payload.iss !== `https://securetoken.google.com/${projectId}` ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec
  ) {
    return null;
  }

  try {
    const certs = await getGoogleCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const sigNorm = sigSeg.replace(/-/g, '+').replace(/_/g, '/');
    const sigPad = sigNorm.length % 4 === 0 ? sigNorm : sigNorm + '='.repeat(4 - (sigNorm.length % 4));
    const sigBuf = Buffer.from(sigPad, 'base64');

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerSeg}.${payloadSeg}`);
    verifier.end();
    if (!verifier.verify(cert, sigBuf)) return null;

    const email = (payload.email || '').toLowerCase();
    const emailVerified = Boolean(payload.email_verified);
    let role: RoleKey = resolveRoleByEmail?.(email) || 'learner';
    if (emailVerified && email === BOOTSTRAP_ADMIN_EMAIL) {
      role = 'super_admin';
    }

    return {
      uid: payload.sub,
      email,
      emailVerified,
      displayName: payload.name || email.split('@')[0] || 'SteamHub User',
      role,
    };
  } catch {
    return null;
  }
}
