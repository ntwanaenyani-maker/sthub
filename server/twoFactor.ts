import crypto from 'node:crypto';
import type { RoleKey } from '../src/types/steamhub.ts';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

// Ephemeral fallback secret for local dev when SESSION_SECRET isn't configured
const DEV_2FA_SECRET = crypto.randomBytes(32).toString('hex');

function getTwoFactorSigningKey(): string {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  return envSecret.length >= 16 ? `2fa:${envSecret}` : DEV_2FA_SECRET;
}

export function generateBase32Secret(byteLength = 20): string {
  const bytes = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length; i += 1) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function decodeBase32(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < cleaned.length; i += 1) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/**
 * Generates an RFC 6238 6-digit TOTP code using HMAC-SHA1 and 30s time steps.
 */
export function generateTotpCode(
  base32Secret: string,
  timestampMs = Date.now(),
  periodSeconds = 30,
  digits = 6
): string {
  const key = decodeBase32(base32Secret);
  if (key.length === 0) return '';
  const counter = Math.floor(timestampMs / 1000 / periodSeconds);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  const mod = 10 ** digits;
  return String(binCode % mod).padStart(digits, '0');
}

export function verifyTotpCode(
  base32Secret: string,
  candidateCode: string,
  timestampMs = Date.now(),
  windowSteps = 1
): boolean {
  const sanitized = candidateCode.replace(/\s+/g, '').trim();
  if (!/^\d{6}$/.test(sanitized)) return false;
  for (let skew = -windowSteps; skew <= windowSteps; skew += 1) {
    const expected = generateTotpCode(base32Secret, timestampMs + skew * 30_000);
    if (
      expected.length === sanitized.length &&
      crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sanitized))
    ) {
      return true;
    }
  }
  return false;
}

export function buildTotpOtpAuthUri(params: {
  issuer: string;
  accountEmail: string;
  secret: string;
}): string {
  const issuer = params.issuer.trim() || 'SteamHub';
  const account = params.accountEmail.trim() || 'user@steamhub.local';
  const label = encodeURIComponent(`${issuer}:${account}`);
  return `otpauth://totp/${label}?secret=${encodeURIComponent(params.secret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

export function maskEmailAddress(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const head = local.slice(0, Math.min(2, local.length));
  return `${head}***@${domain}`;
}

export interface PendingTwoFactorChallenge {
  uid: string;
  username: string;
  displayName: string;
  email: string;
  role: RoleKey;
  region: 'Gauteng North' | 'Limpopo' | 'Western Cape' | 'KwaZulu-Natal';
  nonce: string;
  exp: number;
}

export function signTwoFactorChallenge(
  payload: Omit<PendingTwoFactorChallenge, 'nonce' | 'exp'>,
  ttlMs = 10 * 60 * 1000
): string {
  const full: PendingTwoFactorChallenge = {
    ...payload,
    nonce: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + ttlMs,
  };
  const body = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getTwoFactorSigningKey())
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifyTwoFactorChallenge(
  token: string | undefined
): PendingTwoFactorChallenge | null {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getTwoFactorSigningKey())
    .update(body)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8')
    ) as PendingTwoFactorChallenge;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now() || !parsed.uid) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

interface EmailOtpRecord {
  codeHash: string;
  exp: number;
  attempts: number;
}

export class EmailOtpStore {
  private entries = new Map<string, EmailOtpRecord>();

  private hashCode(uid: string, code: string): string {
    return crypto
      .createHmac('sha256', getTwoFactorSigningKey())
      .update(`${uid}:${code}`)
      .digest('hex');
  }

  issue(uid: string, ttlMs = 5 * 60 * 1000): { code: string; expiresInSeconds: number } {
    const code = String(crypto.randomInt(100000, 1000000));
    this.entries.set(uid, {
      codeHash: this.hashCode(uid, code),
      exp: Date.now() + ttlMs,
      attempts: 0,
    });
    return { code, expiresInSeconds: Math.round(ttlMs / 1000) };
  }

  verify(uid: string, candidate: string): { ok: boolean; error?: string } {
    const rec = this.entries.get(uid);
    if (!rec) {
      return { ok: false, error: 'Request an email verification code first.' };
    }
    if (rec.exp < Date.now()) {
      this.entries.delete(uid);
      return { ok: false, error: 'Verification code expired. Request a new code.' };
    }
    if (rec.attempts >= 5) {
      this.entries.delete(uid);
      return { ok: false, error: 'Too many invalid attempts. Request a new code.' };
    }
    const clean = candidate.replace(/\s+/g, '').trim();
    if (!/^\d{6}$/.test(clean)) {
      rec.attempts += 1;
      return { ok: false, error: 'Enter the 6-digit verification code.' };
    }
    const actual = Buffer.from(this.hashCode(uid, clean), 'hex');
    const expected = Buffer.from(rec.codeHash, 'hex');
    if (actual.length === expected.length && crypto.timingSafeEqual(actual, expected)) {
      this.entries.delete(uid);
      return { ok: true };
    }
    rec.attempts += 1;
    return { ok: false, error: 'Invalid verification code.' };
  }
}

export interface TwoFactorUserState {
  totpSecret?: string;
  pendingTotpSecret?: string;
  emailOtpEnabled: boolean;
  preferredMethod?: 'totp' | 'email';
}

export function shouldRequireTwoFactor(params: {
  addonEnabled: boolean;
  enforcement: 'optional' | 'staff_and_admin' | 'all_roles';
  role: RoleKey;
  userState?: TwoFactorUserState;
}): boolean {
  if (!params.addonEnabled) return false;
  if (params.userState?.totpSecret || params.userState?.emailOtpEnabled) {
    return true;
  }
  if (params.enforcement === 'all_roles') return true;
  if (params.enforcement === 'staff_and_admin') {
    return ['super_admin', 'admin', 'regional_manager', 'teacher', 'billing_officer'].includes(
      params.role
    );
  }
  return false;
}
