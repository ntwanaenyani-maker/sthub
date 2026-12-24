import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  getTiDbConfig,
  hashPassword,
  parseCookieHeader,
  signSessionToken,
  tidbDigestFetch,
  verifyPassword,
  verifySessionToken,
  type SignedSessionPayload,
} from './server/tidbAuth.ts';
import {
  getAllHubAppEntries,
  getHubApp,
  isSafeHttpsUrl,
  listHubApps,
  registerHubApp,
  removeHubApp,
  renderRestrictedNoticeHtml,
} from './server/hubRegistry.ts';
import {
  getTiDbPgError,
  initTiDbPg,
  isTiDbPgReady,
  pgDeleteHubApp,
  pgFindUserByIdentifier,
  pgInsertUser,
  pgIsUserRevoked,
  pgListHubApps,
  pgListUsers,
  pgUpdateUserPassword,
  pgUpdateUserProfile,
  pgUpdateUserStatus,
  pgUpsertHubApp,
  pingTiDbPg,
  resolveTiDbPgConfig,
} from './server/tidbPg.ts';
import {
  ROLE_ASSISTANT_POLICIES,
  resolveEffectiveAssistantRole,
} from './server/assistantPolicy.ts';
import { askRoleScopedAssistant, type AssistantChatTurn } from './server/geminiAssistant.ts';
import { verifyFirebaseIdToken } from './server/firebaseVerify.ts';
import { loadServerSiteConfig, saveServerSiteConfig } from './server/siteStore.ts';
import {
  isValidHomeImageSlot,
  resolveHomeImageFile,
  saveUploadedHomeImage,
} from './server/homeImageStore.ts';
import {
  deleteProtectedVideo,
  getProtectedVideo,
  isSeededVideoId,
  listProtectedVideos,
  resolveVaultFile,
  saveUploadedVideo,
  signVideoStreamToken,
  verifyVideoStreamToken,
} from './server/videoVault.ts';
import {
  addFormSubmission,
  createIntegration,
  deleteIntegration,
  dispatchWebhookEvent,
  listFormSubmissions,
  listPublicIntegrations,
  testIntegration,
  updateIntegration,
} from './server/integrationsStore.ts';
import {
  generateAiSiteEdit,
  getAiBuilderProviderStatuses,
  type AiFocusArea,
} from './server/aiSiteBuilder.ts';
import {
  EmailOtpStore,
  type TwoFactorUserState,
  buildTotpOtpAuthUri,
  generateBase32Secret,
  maskEmailAddress,
  shouldRequireTwoFactor,
  signTwoFactorChallenge,
  verifyTotpCode,
  verifyTwoFactorChallenge,
} from './server/twoFactor.ts';
import {
  getSchoolById,
  loadSchoolsStore,
  registerSchoolRecord,
  saveSchoolsStore,
  updateSchoolWebsite,
  upgradeSchoolSubscription,
} from './server/schoolsStore.ts';
import type {
  AiBuilderProviderId,
  ApiIntegrationKind,
  ApiIntegrationTrigger,
  FormSubmissionRecord,
  RoleKey,
} from './src/types/steamhub.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SESSION_COOKIE = 'steamhub_tidb_sid';
const isProd = process.env.NODE_ENV === 'production';

type Region = 'Gauteng North' | 'Limpopo' | 'Western Cape' | 'KwaZulu-Natal';

interface ServerUserRecord {
  uid: string;
  username: string;
  displayName: string;
  nickname?: string;
  email: string;
  passwordHash: string;
  role: RoleKey;
  region: Region;
  schoolId?: string;
  status: 'active' | 'disabled';
  createdAt: string;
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

const VALID_REGIONS = new Set<Region>([
  'Gauteng North',
  'Limpopo',
  'Western Cape',
  'KwaZulu-Natal',
]);

// Server-side user registry (synced with TiDB Cloud Data Service when endpoint env vars are configured)
const users = new Map<string, ServerUserRecord>();
const revokedSessionIds = new Set<string>();
const twoFactorUsers = new Map<string, TwoFactorUserState>();
const emailOtpStore = new EmailOtpStore();

function seedServerUsers() {
  const defaults: Array<Omit<ServerUserRecord, 'passwordHash' | 'createdAt'> & { pass: string }> = [
    {
      uid: 'u-super',
      username: 'director.steamhub',
      displayName: 'Thandiwe Nkosi',
      email: 'thandiwe@steam4kids.example',
      pass: 'SteamHub2026!',
      role: 'super_admin',
      region: 'Gauteng North',
      schoolId: 'sch-steam4kids',
      status: 'active',
    },
    {
      uid: 'u-admin',
      username: 'admin.radebe',
      displayName: 'Kagiso Radebe',
      email: 'kagiso.radebe@steam4kids.example',
      pass: 'Admin2026!',
      role: 'admin',
      region: 'Gauteng North',
      schoolId: 'sch-steam4kids',
      status: 'active',
    },
    {
      uid: 'u-reg-limpopo',
      username: 'mgr.mokoena',
      displayName: 'Lindiwe Mokoena',
      email: 'lindiwe.m@steam4kids.example',
      pass: 'Manager2026!',
      role: 'regional_manager',
      region: 'Limpopo',
      status: 'active',
    },
    {
      uid: 'u-teacher-1',
      username: 'mr.dlamini',
      displayName: 'Sipho Dlamini',
      email: 'sipho.dlamini@steam4kids.example',
      pass: 'Teach2026!',
      role: 'teacher',
      region: 'Gauteng North',
      status: 'active',
    },
    {
      uid: 'u-learner-1',
      username: 'ava.mokoena',
      displayName: 'Ava Mokoena',
      email: 'ava.mokoena@steam4kids.example',
      pass: 'Learn2026!',
      role: 'learner',
      region: 'Gauteng North',
      status: 'active',
    },
    {
      uid: 'u-parent-1',
      username: 'parent.mokoena',
      displayName: 'Palesa Mokoena',
      email: 'palesa.mokoena@steam4kids.example',
      pass: 'Parent2026!',
      role: 'parent',
      region: 'Gauteng North',
      status: 'active',
    },
    {
      uid: 'u-billing-1',
      username: 'finance.naidoo',
      displayName: 'Devika Naidoo',
      email: 'devika.naidoo@steam4kids.example',
      pass: 'Billing2026!',
      role: 'billing_officer',
      region: 'KwaZulu-Natal',
      status: 'active',
    },
  ];
  for (const item of defaults) {
    users.set(item.username, {
      uid: item.uid,
      username: item.username,
      displayName: item.displayName,
      email: item.email,
      passwordHash: hashPassword(item.pass),
      role: item.role,
      region: item.region,
      ...(item.schoolId ? { schoolId: item.schoolId } : {}),
      status: item.status,
      createdAt: new Date().toISOString(),
    });
  }
}

seedServerUsers();

function findUserByIdentifier(identifier: string): ServerUserRecord | undefined {
  const norm = identifier.trim().toLowerCase();
  const direct = users.get(norm);
  if (direct) return direct;
  for (const rec of users.values()) {
    if (rec.email.toLowerCase() === norm) return rec;
  }
  return undefined;
}

function publicUser(rec: Omit<ServerUserRecord, 'passwordHash'> & { passwordHash?: string }) {
  return {
    uid: rec.uid,
    username: rec.username,
    displayName: rec.displayName,
    ...(rec.nickname ? { nickname: rec.nickname } : {}),
    email: rec.email,
    role: rec.role,
    region: rec.region,
    ...(rec.schoolId ? { schoolId: rec.schoolId } : {}),
    status: rec.status,
    createdAt: rec.createdAt,
  };
}

interface AuthedRequest extends Request {
  sessionUser?: SignedSessionPayload;
}

function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: 1000 * 60 * 60 * 12,
    path: '/',
  });
}

function respondAfterPasswordCheck(
  res: Response,
  authUser: {
    uid: string;
    username: string;
    displayName: string;
    email: string;
    role: RoleKey;
    region: Region;
    status: 'active' | 'disabled';
    createdAt?: string;
  },
  source: string
) {
  const siteCfg = loadServerSiteConfig();
  const addon2fa = siteCfg.addons.find((a) => a.id === 'addon-two-factor-auth');
  const addonEnabled = addon2fa ? addon2fa.enabled : true;
  const userState = twoFactorUsers.get(authUser.uid);

  if (
    shouldRequireTwoFactor({
      addonEnabled,
      enforcement: siteCfg.twoFactor.enforcement,
      role: authUser.role,
      userState,
    })
  ) {
    const methods: ('totp' | 'email')[] = [];
    if (siteCfg.twoFactor.allowTotp && userState?.totpSecret) {
      methods.push('totp');
    }
    if (siteCfg.twoFactor.allowEmailOtp || methods.length === 0) {
      methods.push('email');
    }
    const challengeToken = signTwoFactorChallenge({
      uid: authUser.uid,
      username: authUser.username,
      displayName: authUser.displayName,
      email: authUser.email,
      role: authUser.role,
      region: authUser.region,
    });
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      requires2fa: true,
      challengeToken,
      methods,
      maskedEmail: maskEmailAddress(authUser.email),
      userPreview: {
        displayName: authUser.displayName,
        role: authUser.role,
      },
      source,
    });
  }

  revokedSessionIds.delete(authUser.uid);
  const token = signSessionToken({
    uid: authUser.uid,
    username: authUser.username,
    displayName: authUser.displayName,
    email: authUser.email,
    role: authUser.role,
    region: authUser.region,
  });
  setSessionCookie(res, token);
  return res.json({ user: authUser, source });
}

async function resolveRequestActor(req: Request): Promise<SignedSessionPayload | null> {
  const cookies = parseCookieHeader(req.headers.cookie);
  const authHeader = req.headers.authorization;
  const bearer =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

  // 1. Check TiDB / local HMAC session token (cookie or Bearer)
  const hmacPayload = verifySessionToken(bearer || cookies[SESSION_COOKIE]);
  if (hmacPayload && !revokedSessionIds.has(hmacPayload.uid)) {
    if (isTiDbPgReady()) {
      try {
        if (await pgIsUserRevoked(hmacPayload.uid)) {
          return null;
        }
      } catch {
        // Allow token verification if DB ping transiently fails
      }
    }
    return hmacPayload;
  }

  // 2. Check verified Firebase ID token sent as Bearer header (e.g. Google Sign-In bootstrap admin)
  if (bearer && bearer.split('.').length === 3) {
    const fbUser = await verifyFirebaseIdToken(bearer, (email) => findUserByIdentifier(email)?.role);
    if (!fbUser || revokedSessionIds.has(fbUser.uid)) {
      return null;
    }
    const existing = findUserByIdentifier(fbUser.email);
    if (existing && existing.status === 'disabled') {
      return null;
    }
    return {
      uid: fbUser.uid,
      username: existing?.username || fbUser.email || fbUser.uid,
      displayName: existing?.displayName || fbUser.displayName,
      email: fbUser.email,
      role: fbUser.role,
      region: existing?.region || 'Gauteng North',
      exp: Date.now() + 3600_000,
    };
  }

  return null;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const actor = await resolveRequestActor(req);
  if (!actor) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  req.sessionUser = actor;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.sessionUser) return res.status(401).json({ error: 'Authentication required.' });
  if (!['super_admin', 'admin'].includes(req.sessionUser.role)) {
    return res.status(403).json({ error: 'Administrator permission required.' });
  }
  next();
}

function verifySameOriginRequest(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  if (origin) {
    const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    try {
      const parsedOrigin = new URL(origin);
      if (expectedHost && parsedOrigin.host !== expectedHost) {
        return res.status(403).json({ error: 'Cross-origin mutation rejected.' });
      }
    } catch {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
  }
  next();
}

// Simple in-memory rate limiter for auth endpoints
const attempts = new Map<string, { count: number; resetAt: number }>();
function rateLimitAuth(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return next();
  }
  if (entry.count >= 25) {
    return res.status(429).json({ error: 'Too many authentication attempts. Try again shortly.' });
  }
  entry.count += 1;
  next();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    if (req.path === '/api/videos/upload') return next();
    return express.json({ limit: '512kb' })(req, res, next);
  });

  // Initialize TiDB Cloud Starter (PostgreSQL-compatible) when configured via Secrets
  const pgBoot = await initTiDbPg([...users.values()], getAllHubAppEntries());
  if (pgBoot.connected) {
    console.log(`TiDB Cloud PostgreSQL connected (db: ${pgBoot.database || 'postgres'})`);
    try {
      const savedApps = await pgListHubApps();
      for (const saved of savedApps) {
        if (!getHubApp(saved.id) && isSafeHttpsUrl(saved.url)) {
          registerHubApp(saved);
        }
      }
    } catch {
      // Non-fatal: keep default allowlist
    }
  } else if (resolveTiDbPgConfig().configured) {
    console.warn(`TiDB Cloud PostgreSQL unavailable at boot: ${pgBoot.error || 'connection failed'}`);
  }

  // Health & TiDB Cloud API integration status (never returns keys or passwords!)
  app.get('/api/health', (_req, res) => {
    const cfg = getTiDbConfig();
    const pgCfg = resolveTiDbPgConfig();
    res.json({
      ok: true,
      authProvider: isTiDbPgReady() ? 'tidb-postgresql' : 'tidb-cloud-api',
      tidbConfigured: pgCfg.configured || cfg.configured,
      tidbPostgresConnected: isTiDbPgReady(),
    });
  });

  app.get('/api/tidb/status', async (_req, res) => {
    if (isTiDbPgReady()) {
      const ping = await pingTiDbPg();
      return res.json({
        connected: ping.ok,
        mode: 'tidb-postgresql',
        database: ping.database,
        userCount: ping.userCount,
      });
    }
    const pgCfg = resolveTiDbPgConfig();
    if (pgCfg.configured) {
      return res.json({
        connected: false,
        mode: 'tidb-postgresql',
        message: getTiDbPgError() || 'TiDB Cloud PostgreSQL unreachable; using local server auth store.',
      });
    }
    const cfg = getTiDbConfig();
    if (!cfg.configured) {
      return res.json({
        connected: false,
        mode: 'local-session',
        message:
          'Set TIDB_DATABASE_URL (or TIDB_PG_HOST/USER/PASSWORD) in Secrets to connect live TiDB Cloud PostgreSQL auth.',
      });
    }
    try {
      const check = await tidbDigestFetch('/health');
      return res.json({
        connected: check.ok,
        mode: 'tidb-data-service',
        status: check.status,
      });
    } catch {
      return res.json({
        connected: false,
        mode: 'local-session',
        message: 'TiDB Cloud endpoint unreachable; using local server auth store.',
      });
    }
  });

  // Authenticate via TiDB Cloud Data Service (when configured) or secure scrypt server store
  app.post('/api/auth/login', rateLimitAuth, async (req, res) => {
    const identifier = String(req.body?.identifier || req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!identifier || !password || identifier.length > 160 || password.length > 200) {
      return res.status(400).json({ error: 'Enter your username or email and password.' });
    }

    if (isTiDbPgReady()) {
      try {
        const pgUser = await pgFindUserByIdentifier(identifier);
        if (!pgUser || pgUser.status !== 'active' || !verifyPassword(password, pgUser.passwordHash)) {
          return res.status(401).json({ error: 'Invalid username, email, or password.' });
        }
        return respondAfterPasswordCheck(res, publicUser(pgUser), 'tidb-postgresql');
      } catch {
        // Fall through cleanly if TiDB connection drops transiently
      }
    }

    const cfg = getTiDbConfig();
    if (cfg.configured) {
      try {
        const remote = await tidbDigestFetch(`/users/by-username?username=${encodeURIComponent(identifier)}`);
        if (remote.ok && remote.data && typeof remote.data === 'object') {
          const rows = (remote.data as { data?: { rows?: Array<Record<string, unknown>> } }).data?.rows || [];
          const row = rows[0];
          if (row && String(row.status) === 'active' && typeof row.password_hash === 'string') {
            if (verifyPassword(password, row.password_hash)) {
              const roleCandidate = String(row.role) as RoleKey;
              const regionCandidate = String(row.region || 'Gauteng North') as Region;
              const user = {
                uid: String(row.id || `tidb-${identifier}`),
                username: String(row.username || identifier),
                displayName: String(row.display_name || identifier),
                email: String(row.email || `${identifier}@steam4kids.example`),
                role: VALID_ROLES.has(roleCandidate) ? roleCandidate : 'learner',
                region: VALID_REGIONS.has(regionCandidate) ? regionCandidate : 'Gauteng North',
                status: 'active' as const,
              };
              return respondAfterPasswordCheck(res, user, 'tidb');
            }
            return res.status(401).json({ error: 'Invalid credentials.' });
          }
        }
      } catch {
        // Fall through cleanly to local store if remote endpoint is unavailable
      }
    }

    const localUser = findUserByIdentifier(identifier);
    if (!localUser || localUser.status !== 'active' || !verifyPassword(password, localUser.passwordHash)) {
      return res.status(401).json({ error: 'Invalid username, email, or password.' });
    }

    return respondAfterPasswordCheck(
      res,
      publicUser(localUser),
      cfg.configured ? 'tidb-fallback' : 'local'
    );
  });

  // Two-Factor Authentication verification & enrollment endpoints
  app.post('/api/2fa/email/send', verifySameOriginRequest, rateLimitAuth, async (req, res) => {
    const challengeToken =
      typeof req.body?.challengeToken === 'string' ? req.body.challengeToken : undefined;
    const challenge = verifyTwoFactorChallenge(challengeToken);
    const actor = challenge ? null : await resolveRequestActor(req);
    const target = challenge || actor;
    if (!target) {
      return res.status(401).json({ error: 'Valid login challenge or active session required.' });
    }

    const { code, expiresInSeconds } = emailOtpStore.issue(target.uid);
    const webhookUrl = (process.env.SMTP_WEBHOOK_URL || '').trim();
    if (webhookUrl && isSafeHttpsUrl(webhookUrl)) {
      try {
        await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: target.email,
            subject: 'SteamHub Two-Factor Verification Code',
            code,
            expiresInSeconds,
          }),
          signal: AbortSignal.timeout(5000),
        });
        res.setHeader('Cache-Control', 'no-store');
        return res.json({
          sent: true,
          maskedEmail: maskEmailAddress(target.email),
          expiresInSeconds,
          deliveryMode: 'email',
        });
      } catch {
        return res.status(502).json({ error: 'Email OTP delivery gateway unreachable.' });
      }
    }

    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      sent: true,
      maskedEmail: maskEmailAddress(target.email),
      expiresInSeconds,
      deliveryMode: 'sandbox',
      ...(!isProd ? { sandboxCode: code } : {}),
    });
  });

  app.post('/api/auth/verify-2fa', verifySameOriginRequest, rateLimitAuth, async (req, res) => {
    const challengeToken = String(req.body?.challengeToken || '');
    const method = req.body?.method === 'totp' ? 'totp' : 'email';
    const code = String(req.body?.code || '').trim();

    const challenge = verifyTwoFactorChallenge(challengeToken);
    if (!challenge) {
      return res.status(401).json({ error: 'Two-factor session expired. Sign in again.' });
    }

    const siteCfg = loadServerSiteConfig();
    const userState = twoFactorUsers.get(challenge.uid);

    if (method === 'totp') {
      if (!siteCfg.twoFactor.allowTotp || !userState?.totpSecret) {
        return res.status(400).json({ error: 'Authenticator app verification is not enrolled for this account.' });
      }
      if (!verifyTotpCode(userState.totpSecret, code)) {
        return res.status(401).json({ error: 'Invalid authenticator code.' });
      }
    } else {
      if (!siteCfg.twoFactor.allowEmailOtp) {
        return res.status(400).json({ error: 'Email OTP verification is disabled by policy.' });
      }
      const verified = emailOtpStore.verify(challenge.uid, code);
      if (!verified.ok) {
        return res.status(401).json({ error: verified.error || 'Invalid email verification code.' });
      }
    }

    revokedSessionIds.delete(challenge.uid);
    const token = signSessionToken({
      uid: challenge.uid,
      username: challenge.username,
      displayName: challenge.displayName,
      email: challenge.email,
      role: challenge.role,
      region: challenge.region,
    });
    setSessionCookie(res, token);
    const localRec = users.get(challenge.username);
    return res.json({
      user: localRec
        ? publicUser(localRec)
        : {
            uid: challenge.uid,
            username: challenge.username,
            displayName: challenge.displayName,
            email: challenge.email,
            role: challenge.role,
            region: challenge.region,
            status: 'active' as const,
            createdAt: new Date().toISOString(),
          },
      verifiedWith: method,
    });
  });

  app.get('/api/2fa/status', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.sessionUser!.uid;
    const userState = twoFactorUsers.get(uid);
    const siteCfg = loadServerSiteConfig();
    const addon = siteCfg.addons.find((a) => a.id === 'addon-two-factor-auth');
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      totpEnabled: Boolean(userState?.totpSecret),
      emailOtpEnabled: Boolean(userState?.emailOtpEnabled),
      policy: siteCfg.twoFactor,
      addonEnabled: addon ? addon.enabled : true,
    });
  });

  app.post('/api/2fa/totp/setup', verifySameOriginRequest, requireAuth, (req: AuthedRequest, res) => {
    const actor = req.sessionUser!;
    const siteCfg = loadServerSiteConfig();
    const secret = generateBase32Secret();
    const prev = twoFactorUsers.get(actor.uid) || { emailOtpEnabled: false };
    twoFactorUsers.set(actor.uid, { ...prev, pendingTotpSecret: secret });
    const otpauthUri = buildTotpOtpAuthUri({
      issuer: siteCfg.twoFactor.issuerName || siteCfg.brandName || 'SteamHub',
      accountEmail: actor.email,
      secret,
    });
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ secret, otpauthUri });
  });

  app.post('/api/2fa/totp/confirm', verifySameOriginRequest, requireAuth, (req: AuthedRequest, res) => {
    const actor = req.sessionUser!;
    const code = String(req.body?.code || '').trim();
    const prev = twoFactorUsers.get(actor.uid);
    if (!prev?.pendingTotpSecret) {
      return res.status(400).json({ error: 'Generate an authenticator QR code first.' });
    }
    if (!verifyTotpCode(prev.pendingTotpSecret, code)) {
      return res.status(400).json({ error: 'Code does not match. Check device clock and try again.' });
    }
    twoFactorUsers.set(actor.uid, {
      ...prev,
      totpSecret: prev.pendingTotpSecret,
      pendingTotpSecret: undefined,
      preferredMethod: 'totp',
    });
    return res.json({ totpEnabled: true });
  });

  app.post('/api/2fa/email/enable', verifySameOriginRequest, requireAuth, (req: AuthedRequest, res) => {
    const actor = req.sessionUser!;
    const code = String(req.body?.code || '').trim();
    const verified = emailOtpStore.verify(actor.uid, code);
    if (!verified.ok) {
      return res.status(400).json({ error: verified.error || 'Invalid email verification code.' });
    }
    const prev = twoFactorUsers.get(actor.uid) || { emailOtpEnabled: false };
    twoFactorUsers.set(actor.uid, {
      ...prev,
      emailOtpEnabled: true,
      preferredMethod: prev.totpSecret ? prev.preferredMethod : 'email',
    });
    return res.json({ emailOtpEnabled: true });
  });

  app.post('/api/2fa/disable', verifySameOriginRequest, requireAuth, (req: AuthedRequest, res) => {
    const actor = req.sessionUser!;
    const target = req.body?.method === 'totp' || req.body?.method === 'email' ? req.body.method : 'all';
    const prev = twoFactorUsers.get(actor.uid);
    if (!prev) return res.json({ totpEnabled: false, emailOtpEnabled: false });
    const next: TwoFactorUserState = {
      totpSecret: target === 'all' || target === 'totp' ? undefined : prev.totpSecret,
      pendingTotpSecret: undefined,
      emailOtpEnabled: target === 'all' || target === 'email' ? false : prev.emailOtpEnabled,
      preferredMethod: prev.preferredMethod,
    };
    twoFactorUsers.set(actor.uid, next);
    return res.json({
      totpEnabled: Boolean(next.totpSecret),
      emailOtpEnabled: next.emailOtpEnabled,
    });
  });

  // Register a new learner account (public sign-up strictly enforces lowest-privilege learner role)
  app.post('/api/auth/register', rateLimitAuth, async (req, res) => {
    const displayName = String(req.body?.displayName || '').trim();
    const username = String(req.body?.username || '').trim().toLowerCase();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const regionRaw = String(req.body?.region || 'Gauteng North') as Region;

    if (
      displayName.length < 2 ||
      displayName.length > 120 ||
      !/^[a-z0-9._-]{3,60}$/.test(username) ||
      !email.includes('@') ||
      password.length < 8 ||
      password.length > 200
    ) {
      return res.status(400).json({
        error: 'Provide a valid name, username (letters/numbers/._-), email, and password (8+ characters).',
      });
    }

    if (findUserByIdentifier(username) || findUserByIdentifier(email)) {
      return res.status(409).json({ error: 'An account with that username or email already exists.' });
    }

    const newUser: ServerUserRecord = {
      uid: `u-${Date.now().toString(36)}`,
      username,
      displayName,
      email,
      passwordHash: hashPassword(password),
      role: 'learner',
      region: VALID_REGIONS.has(regionRaw) ? regionRaw : 'Gauteng North',
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    if (isTiDbPgReady()) {
      try {
        const existing =
          (await pgFindUserByIdentifier(username)) || (await pgFindUserByIdentifier(email));
        if (existing) {
          return res.status(409).json({ error: 'An account with that username or email already exists.' });
        }
        await pgInsertUser(newUser);
        users.set(newUser.username, newUser);
        const token = signSessionToken({
          uid: newUser.uid,
          username: newUser.username,
          displayName: newUser.displayName,
          email: newUser.email,
          role: newUser.role,
          region: newUser.region,
        });
        setSessionCookie(res, token);
        return res.status(201).json({ user: publicUser(newUser), source: 'tidb-postgresql' });
      } catch (err) {
        if ((err as { code?: string })?.code === '23505') {
          return res.status(409).json({ error: 'An account with that username or email already exists.' });
        }
        // Fall through to local store on transient error
      }
    }

    users.set(newUser.username, newUser);

    const cfg = getTiDbConfig();
    if (cfg.configured) {
      try {
        await tidbDigestFetch('/users', {
          method: 'POST',
          body: {
            username: newUser.username,
            display_name: newUser.displayName,
            email: newUser.email,
            password_hash: newUser.passwordHash,
            role: newUser.role,
            region: newUser.region,
            status: newUser.status,
          },
        });
      } catch {
        // Account still works in local server registry
      }
    }

    const token = signSessionToken({
      uid: newUser.uid,
      username: newUser.username,
      displayName: newUser.displayName,
      email: newUser.email,
      role: newUser.role,
      region: newUser.region,
    });
    setSessionCookie(res, token);
    return res.status(201).json({ user: publicUser(newUser), source: cfg.configured ? 'tidb' : 'local' });
  });

  // Non-failing session check for initial app boot (avoids 401 console noise when logged out)
  app.get('/api/auth/session', async (req, res) => {
    const cookies = parseCookieHeader(req.headers.cookie);
    const authHeader = req.headers.authorization;
    const bearer =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const token = bearer || cookies[SESSION_COOKIE];
    const payload = verifySessionToken(token);
    if (!payload || revokedSessionIds.has(payload.uid)) {
      return res.json({ authenticated: false, user: null });
    }
    if (isTiDbPgReady()) {
      try {
        if (await pgIsUserRevoked(payload.uid)) {
          return res.json({ authenticated: false, user: null });
        }
        const pgUser = await pgFindUserByIdentifier(payload.username);
        return res.json({
          authenticated: true,
          user: pgUser ? publicUser(pgUser) : payload,
        });
      } catch {
        // Fall back to verified token payload on transient error
      }
    }
    const rec = users.get(payload.username);
    return res.json({
      authenticated: true,
      user: rec ? publicUser(rec) : payload,
    });
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthedRequest, res) => {
    if (isTiDbPgReady()) {
      try {
        const pgUser = await pgFindUserByIdentifier(req.sessionUser!.username);
        if (pgUser) return res.json({ user: publicUser(pgUser) });
      } catch {
        // Fall back to local cache
      }
    }
    const rec = users.get(req.sessionUser!.username);
    if (!rec) {
      return res.json({ user: req.sessionUser });
    }
    return res.json({ user: publicUser(rec) });
  });

  app.patch('/api/auth/profile', verifySameOriginRequest, requireAuth, async (req: AuthedRequest, res) => {
    const actor = req.sessionUser!;
    const rawNickname = typeof req.body?.nickname === 'string' ? req.body.nickname.trim().slice(0, 60) : undefined;
    const rawRegion = String(req.body?.region || actor.region) as Region;
    const nextRegion = VALID_REGIONS.has(rawRegion) ? rawRegion : actor.region;
    // Full name (displayName) is strictly immutable for non-admin self-updates
    if (isTiDbPgReady()) {
      try {
        const updatedPg = await pgUpdateUserProfile(actor.uid, {
          nickname: rawNickname ?? null,
          region: nextRegion,
        });
        if (updatedPg) {
          const localRec = users.get(updatedPg.username);
          if (localRec) {
            localRec.nickname = updatedPg.nickname;
            localRec.region = updatedPg.region;
          }
          return res.json({ user: publicUser(updatedPg) });
        }
      } catch {
        // Fall through cleanly to in-memory store
      }
    }
    const localRec = findUserByIdentifier(actor.username) || [...users.values()].find((u) => u.uid === actor.uid);
    if (localRec) {
      if (rawNickname !== undefined) {
        localRec.nickname = rawNickname || undefined;
      }
      localRec.region = nextRegion;
      return res.json({ user: publicUser(localRec) });
    }
    return res.json({
      user: {
        uid: actor.uid,
        username: actor.username,
        displayName: actor.displayName,
        ...(rawNickname ? { nickname: rawNickname } : {}),
        email: actor.email,
        role: actor.role,
        region: nextRegion,
        status: 'active' as const,
      },
    });
  });

  app.post('/api/auth/change-password', verifySameOriginRequest, rateLimitAuth, requireAuth, async (req: AuthedRequest, res) => {
    const actor = req.sessionUser!;
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Enter both your current password and your new password.' });
    }
    if (newPassword.length < 8 || newPassword.length > 200) {
      return res.status(400).json({ error: 'New password must be between 8 and 200 characters.' });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ error: 'Choose a new password that differs from your current password.' });
    }

    if (isTiDbPgReady()) {
      try {
        const pgUser = await pgFindUserByIdentifier(actor.username);
        if (pgUser) {
          if (!verifyPassword(currentPassword, pgUser.passwordHash)) {
            return res.status(401).json({ error: 'Current password is incorrect.' });
          }
          const nextHash = hashPassword(newPassword);
          await pgUpdateUserPassword(pgUser.uid, nextHash);
          const localRec = users.get(pgUser.username);
          if (localRec) localRec.passwordHash = nextHash;
          res.setHeader('Cache-Control', 'no-store');
          return res.json({ ok: true, message: 'Password updated cleanly.' });
        }
      } catch {
        // Fall through to local registry if PG transient error
      }
    }

    const localRec = findUserByIdentifier(actor.username) || [...users.values()].find((u) => u.uid === actor.uid);
    if (!localRec) {
      return res.status(400).json({
        error: 'Google Workspace / Firebase accounts manage their password via Google Security Settings.',
      });
    }
    if (!verifyPassword(currentPassword, localRec.passwordHash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    localRec.passwordHash = hashPassword(newPassword);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, message: 'Password updated cleanly.' });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.clearCookie(SESSION_COOKIE, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd,
      path: '/',
    });
    return res.status(204).end();
  });

  // Admin-only user management endpoints
  app.get('/api/users', requireAuth, requireAdmin, async (_req, res) => {
    if (isTiDbPgReady()) {
      try {
        const rows = await pgListUsers();
        return res.json({ users: rows.map(publicUser), source: 'tidb-postgresql' });
      } catch {
        // Fall back to local cache on transient error
      }
    }
    const list = [...users.values()].map(publicUser);
    return res.json({ users: list, source: 'local' });
  });

  app.post('/api/users', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const displayName = String(req.body?.displayName || '').trim();
    const username = String(req.body?.username || '').trim().toLowerCase();
    const email = String(req.body?.email || `${username}@steam4kids.example`).trim().toLowerCase();
    const password = String(req.body?.password || 'SteamTemp2026!');
    const role = String(req.body?.role || 'learner') as RoleKey;
    const region = String(req.body?.region || 'Gauteng North') as Region;

    if (!displayName || !/^[a-z0-9._-]{3,60}$/.test(username) || !VALID_ROLES.has(role)) {
      return res.status(400).json({ error: 'Invalid user details.' });
    }
    if ((role === 'admin' || role === 'super_admin') && req.sessionUser!.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only a Super Administrator can create administrator accounts.' });
    }
    if (findUserByIdentifier(username)) {
      return res.status(409).json({ error: 'Username already exists.' });
    }

    const newUser: ServerUserRecord = {
      uid: `u-${Date.now().toString(36)}`,
      username,
      displayName,
      email,
      passwordHash: hashPassword(password),
      role,
      region: VALID_REGIONS.has(region) ? region : 'Gauteng North',
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    if (isTiDbPgReady()) {
      try {
        const existing = await pgFindUserByIdentifier(username);
        if (existing) return res.status(409).json({ error: 'Username already exists.' });
        await pgInsertUser(newUser);
      } catch (err) {
        if ((err as { code?: string })?.code === '23505') {
          return res.status(409).json({ error: 'Username or email already exists.' });
        }
        return res.status(500).json({ error: 'Failed to save user to TiDB Cloud.' });
      }
    }
    users.set(newUser.username, newUser);

    return res.status(201).json({ user: publicUser(newUser) });
  });

  app.patch('/api/users/:uid/status', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const status = req.body?.status;
    if (status !== 'active' && status !== 'disabled') {
      return res.status(400).json({ error: 'Status must be active or disabled.' });
    }
    if (req.params.uid === req.sessionUser!.uid) {
      return res.status(400).json({ error: 'You cannot disable your own account.' });
    }
    if (isTiDbPgReady()) {
      try {
        const updated = await pgUpdateUserStatus(req.params.uid, status);
        if (!updated) return res.status(404).json({ error: 'User not found.' });
        if (status === 'disabled') revokedSessionIds.add(updated.uid);
        else revokedSessionIds.delete(updated.uid);
        const localRec = users.get(updated.username);
        if (localRec) localRec.status = status;
        return res.json({ user: publicUser(updated) });
      } catch {
        return res.status(500).json({ error: 'Failed to update user status in TiDB Cloud.' });
      }
    }
    for (const rec of users.values()) {
      if (rec.uid === req.params.uid) {
        rec.status = status;
        if (status === 'disabled') revokedSessionIds.add(rec.uid);
        else revokedSessionIds.delete(rec.uid);
        return res.json({ user: publicUser(rec) });
      }
    }
    return res.status(404).json({ error: 'User not found.' });
  });

  // Innovator Hub allowlisted app links & opaque in-app launcher
  app.get('/api/hub/apps', async (req, res) => {
    const actor = await resolveRequestActor(req);
    const isAdmin = !!actor && (actor.role === 'super_admin' || actor.role === 'admin');
    return res.json({ apps: listHubApps(isAdmin), canViewUrls: isAdmin });
  });

  app.post('/api/hub/apps', verifySameOriginRequest, requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const id = String(req.body?.id || '').trim().toLowerCase();
    const name = String(req.body?.name || '').trim();
    const url = String(req.body?.url || '').trim();
    if (!id || !name || !isSafeHttpsUrl(url)) {
      return res.status(400).json({ error: 'Provide a valid app ID, name, and public HTTPS URL.' });
    }
    try {
      const created = registerHubApp({
        id,
        name,
        url,
        framePolicy: req.body?.framePolicy === 'restricted' ? 'restricted' : 'direct',
      });
      if (isTiDbPgReady()) {
        await pgUpsertHubApp(created).catch(() => undefined);
      }
      return res.status(201).json({ app: created });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid app configuration.' });
    }
  });

  app.delete('/api/hub/apps/:appId', verifySameOriginRequest, requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const appId = String(req.params.appId || '');
    const removed = removeHubApp(appId);
    if (!removed) return res.status(404).json({ error: 'App not found.' });
    if (isTiDbPgReady()) {
      await pgDeleteHubApp(appId).catch(() => undefined);
    }
    return res.status(204).end();
  });

  app.get('/api/hub/launch/:appId', (req, res) => {
    const appId = String(req.params.appId || '').trim().toLowerCase();
    const theme = req.query.theme === 'dark' ? 'dark' : 'light';
    const entry = getHubApp(appId);
    if (!entry) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(404).send(renderRestrictedNoticeHtml('Requested tool', theme));
    }
    if (entry.framePolicy === 'builtin') {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(204).end();
    }
    const targetUrl = entry.embedUrl || entry.url;
    if (entry.framePolicy === 'restricted' || !isSafeHttpsUrl(targetUrl)) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(renderRestrictedNoticeHtml(entry.name, theme));
    }
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');
    return res.redirect(302, targetUrl);
  });

  // Editable Home Page, Security Guards, Addons & Platform Settings API
  app.get('/api/site-config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ config: loadServerSiteConfig() });
  });

  app.put('/api/site-config', verifySameOriginRequest, requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    if (!req.body || typeof req.body !== 'object') {
      return res.status(400).json({ error: 'Invalid settings payload.' });
    }
    const existing = loadServerSiteConfig();
    const payload = { ...(req.body as Record<string, unknown>) };

    // Only Super Administrators may toggle Super-Admin feature modules, alter 2FA/infrastructure policy, change SaaS pricing, edit custom roles/modules, or replace Logo/Home/Login images
    if (req.sessionUser!.role !== 'super_admin') {
      payload.twoFactor = existing.twoFactor;
      payload.pricing = existing.pricing;
      payload.infrastructure = existing.infrastructure;
      payload.customModules = existing.customModules;
      payload.brandLogoUrl = existing.brandLogoUrl;
      payload.customRoles = existing.customRoles;
      if (payload.homePage && typeof payload.homePage === 'object') {
        payload.homePage = {
          ...(payload.homePage as Record<string, unknown>),
          heroImageUrl: existing.homePage.heroImageUrl,
          editorialThemeImageUrl: existing.homePage.editorialThemeImageUrl,
          midnightThemeImageUrl: existing.homePage.midnightThemeImageUrl,
        };
      }
      if (payload.loginPage && typeof payload.loginPage === 'object') {
        payload.loginPage = {
          ...(payload.loginPage as Record<string, unknown>),
          showcaseImageUrl: existing.loginPage.showcaseImageUrl,
        };
      }
      if (Array.isArray(payload.addons)) {
        const superMap = new Map(
          existing.addons.filter((a) => a.superAdminOnly).map((a) => [a.id, a])
        );
        const existingPriceMap = new Map(
          existing.addons.map((a) => [
            a.id,
            { priceMonthlyZar: a.priceMonthlyZar, priceAnnualZar: a.priceAnnualZar },
          ])
        );
        payload.addons = (payload.addons as Array<Record<string, unknown>>).map((item) => {
          const itemId = typeof item?.id === 'string' ? item.id : '';
          const locked = itemId ? superMap.get(itemId) : undefined;
          if (locked) return locked;
          const prevPrices = existingPriceMap.get(itemId);
          return prevPrices ? { ...item, ...prevPrices } : item;
        });
      }
    }

    const updated = saveServerSiteConfig(payload);
    return res.json({ config: updated });
  });

  app.post(
    '/api/site-config/home-image',
    verifySameOriginRequest,
    requireAuth,
    (req: AuthedRequest, res, next) => {
      if (req.sessionUser?.role !== 'super_admin') {
        return res.status(403).json({ error: 'Only Super Administrators can upload or replace platform images.' });
      }
      return next();
    },
    express.raw({
      type: ['image/png', 'image/jpeg', 'image/webp', 'application/octet-stream'],
      limit: '5mb',
    }),
    (req: AuthedRequest, res) => {
      const slot = String(req.headers['x-image-slot'] || 'hero').trim();
      if (!isValidHomeImageSlot(slot)) {
        return res.status(400).json({ error: 'Invalid target image slot.' });
      }
      if (!Buffer.isBuffer(req.body) || req.body.length < 12) {
        return res.status(400).json({ error: 'Select a valid PNG, JPEG, or WebP image (up to 5 MB).' });
      }

      const existing = loadServerSiteConfig();
      const previousUrl =
        slot === 'brand_logo'
          ? existing.brandLogoUrl
          : slot === 'editorial'
          ? existing.homePage.editorialThemeImageUrl
          : slot === 'midnight'
          ? existing.homePage.midnightThemeImageUrl
          : slot === 'flagship'
          ? existing.homePage.flagshipThemeImageUrl
          : slot === 'login_showcase'
          ? existing.loginPage.showcaseImageUrl
          : slot === 'home_gallery'
          ? undefined
          : existing.homePage.heroImageUrl;

      try {
        const saved = saveUploadedHomeImage({ slot, buffer: req.body, previousUrl });
        if (slot === 'home_gallery') {
          return res.json({
            imageUrl: saved.imageUrl,
            mimeType: saved.mimeType,
            sizeBytes: saved.sizeBytes,
          });
        }
        const nextHome = { ...existing.homePage };
        const nextLogin = { ...existing.loginPage };
        let nextBrandLogo = existing.brandLogoUrl;

        if (slot === 'brand_logo') {
          nextBrandLogo = saved.imageUrl;
        } else if (slot === 'hero') {
          nextHome.heroImageUrl = saved.imageUrl;
        } else if (slot === 'editorial') {
          nextHome.editorialThemeImageUrl = saved.imageUrl;
          if (nextHome.theme === 'editorial') {
            nextHome.heroImageUrl = saved.imageUrl;
          }
        } else if (slot === 'midnight') {
          nextHome.midnightThemeImageUrl = saved.imageUrl;
          if (nextHome.theme === 'midnight') {
            nextHome.heroImageUrl = saved.imageUrl;
          }
        } else if (slot === 'flagship') {
          nextHome.flagshipThemeImageUrl = saved.imageUrl;
          if (nextHome.theme === 'flagship_landing') {
            nextHome.heroImageUrl = saved.imageUrl;
          }
        } else if (slot === 'login_showcase') {
          nextLogin.showcaseImageUrl = saved.imageUrl;
        }

        const updated = saveServerSiteConfig({
          ...existing,
          brandLogoUrl: nextBrandLogo,
          homePage: nextHome,
          loginPage: nextLogin,
        });
        return res.status(201).json({
          imageUrl: saved.imageUrl,
          mimeType: saved.mimeType,
          sizeBytes: saved.sizeBytes,
          config: updated,
        });
      } catch (err) {
        return res.status(400).json({
          error: err instanceof Error ? err.message : 'Unable to save uploaded image.',
        });
      }
    }
  );

  app.get('/api/media/home/:filename', (req, res) => {
    const filename = String(req.params.filename || '').trim();
    const resolved = resolveHomeImageFile(filename);
    if (!resolved || !fs.existsSync(resolved.filePath)) {
      return res.status(404).json({ error: 'Image not found.' });
    }
    res.setHeader('Content-Type', resolved.mimeType);
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.sendFile(resolved.filePath);
  });

  // Institutional Multi-School Signup, Paid Feature Management, Branch Allocation & Home Page / Website Linking
  app.get('/api/schools', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.sessionUser!;
    const allSchools = loadSchoolsStore();
    if (actor.role === 'super_admin') {
      return res.json({ schools: allSchools });
    }
    const localRec = users.get(actor.username);
    const matching = allSchools.filter(
      (s) => s.ownerUserId === actor.uid || (localRec?.schoolId && s.id === localRec.schoolId)
    );
    return res.json({ schools: matching });
  });

  app.post('/api/schools/register', rateLimitAuth, async (req, res) => {
    const siteCfg = loadServerSiteConfig();
    if (!siteCfg.pricing.allowSchoolSelfSignup) {
      return res.status(403).json({
        error: 'Institutional self-registration is currently disabled by the Super Administrator.',
      });
    }

    const schoolName = String(req.body?.schoolName || '').trim();
    const schoolType = (req.body?.schoolType || 'Combined Academy') as Parameters<
      typeof registerSchoolRecord
    >[0]['schoolType'];
    const city = String(req.body?.city || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const region = String(req.body?.region || 'Gauteng North') as Region;
    const ownerName = String(req.body?.ownerName || '').trim();
    const username = String(req.body?.username || '').trim().toLowerCase();
    const ownerEmail = String(req.body?.ownerEmail || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const billingCycle = req.body?.billingCycle === 'annual' ? 'annual' : 'monthly';
    const paidAddonIds = Array.isArray(req.body?.paidAddonIds)
      ? (req.body.paidAddonIds as unknown[]).map((v) => String(v))
      : [];
    const extraBranchesPurchased = Number(req.body?.extraBranchesPurchased || 0);
    const websiteMode = req.body?.websiteMode === 'external_link' ? 'external_link' : 'built_in_homepage';
    const externalWebsiteUrl =
      typeof req.body?.externalWebsiteUrl === 'string' ? req.body.externalWebsiteUrl : undefined;
    const customHomePage =
      req.body?.customHomePage && typeof req.body.customHomePage === 'object'
        ? (req.body.customHomePage as Record<string, unknown>)
        : undefined;

    if (
      ownerName.length < 2 ||
      ownerName.length > 80 ||
      !/^[a-z0-9._-]{3,60}$/.test(username) ||
      !ownerEmail.includes('@') ||
      password.length < 8 ||
      password.length > 200
    ) {
      return res.status(400).json({
        error:
          'Provide a valid admin name, username (letters/numbers/._-), email, and password (8+ characters).',
      });
    }

    if (findUserByIdentifier(username) || findUserByIdentifier(ownerEmail)) {
      return res.status(409).json({
        error: 'An administrator account with that username or email already exists.',
      });
    }

    const ownerUid = `u-${Date.now().toString(36)}`;
    const registered = registerSchoolRecord({
      name: schoolName,
      schoolType,
      ownerUserId: ownerUid,
      ownerName,
      ownerEmail,
      region,
      city,
      phone,
      billingCycle,
      paidAddonIds,
      extraBranchesPurchased,
      websiteMode,
      externalWebsiteUrl,
      customHomePage,
      pricing: siteCfg.pricing,
      addons: siteCfg.addons,
    });

    if (!registered.ok) {
      return res.status(400).json({ error: registered.error });
    }

    const newAdmin: ServerUserRecord = {
      uid: ownerUid,
      username,
      displayName: ownerName,
      email: ownerEmail,
      passwordHash: hashPassword(password),
      role: 'admin',
      region: VALID_REGIONS.has(region) ? region : 'Gauteng North',
      schoolId: registered.school.id,
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    users.set(newAdmin.username, newAdmin);

    if (isTiDbPgReady()) {
      await pgInsertUser(newAdmin).catch(() => undefined);
    }

    const token = signSessionToken({
      uid: newAdmin.uid,
      username: newAdmin.username,
      displayName: newAdmin.displayName,
      email: newAdmin.email,
      role: newAdmin.role,
      region: newAdmin.region,
    });
    setSessionCookie(res, token);

    return res.status(201).json({
      school: registered.school,
      primaryBranch: registered.primaryBranch,
      user: publicUser(newAdmin),
      source: 'local',
    });
  });

  function canManageSchool(actor: SignedSessionPayload, schoolId: string): boolean {
    if (actor.role === 'super_admin') return true;
    if (actor.role !== 'admin') return false;
    const target = getSchoolById(schoolId);
    if (!target) return false;
    const localRec = users.get(actor.username);
    return target.ownerUserId === actor.uid || localRec?.schoolId === schoolId;
  }

  app.post(
    '/api/schools/:id/upgrade',
    verifySameOriginRequest,
    requireAuth,
    (req: AuthedRequest, res) => {
      const schoolId = String(req.params.id || '');
      if (!canManageSchool(req.sessionUser!, schoolId)) {
        return res.status(403).json({ error: 'Only the school administrator or Super Admin may upgrade features.' });
      }
      const siteCfg = loadServerSiteConfig();
      const result = upgradeSchoolSubscription({
        schoolId,
        addAddonIds: Array.isArray(req.body?.addAddonIds)
          ? (req.body.addAddonIds as unknown[]).map((v) => String(v))
          : [],
        addExtraBranches: Number(req.body?.addExtraBranches || 0),
        billingCycle:
          req.body?.billingCycle === 'annual' || req.body?.billingCycle === 'monthly'
            ? req.body.billingCycle
            : undefined,
        pricing: siteCfg.pricing,
        addons: siteCfg.addons,
      });
      if (!result.ok) {
        return res.status(400).json({ error: result.error });
      }
      return res.json({ school: result.school, chargedZar: result.chargedZar });
    }
  );

  app.patch(
    '/api/schools/:id/website',
    verifySameOriginRequest,
    requireAuth,
    (req: AuthedRequest, res) => {
      const schoolId = String(req.params.id || '');
      if (!canManageSchool(req.sessionUser!, schoolId)) {
        return res.status(403).json({ error: 'Only the school administrator or Super Admin may configure the school website.' });
      }
      const result = updateSchoolWebsite({
        schoolId,
        websiteMode:
          req.body?.websiteMode === 'external_link' ? 'external_link' : 'built_in_homepage',
        externalWebsiteUrl:
          typeof req.body?.externalWebsiteUrl === 'string' ? req.body.externalWebsiteUrl : undefined,
        customHomePage:
          req.body?.customHomePage && typeof req.body.customHomePage === 'object'
            ? (req.body.customHomePage as Record<string, unknown>)
            : undefined,
      });
      if (!result.ok) {
        return res.status(400).json({ error: result.error });
      }
      return res.json({ school: result.school });
    }
  );

  app.post(
    '/api/schools/:id/branches',
    verifySameOriginRequest,
    requireAuth,
    (req: AuthedRequest, res) => {
      const schoolId = String(req.params.id || '');
      if (!canManageSchool(req.sessionUser!, schoolId)) {
        return res.status(403).json({ error: 'Only the school administrator or Super Admin may add branch campuses.' });
      }
      const list = loadSchoolsStore();
      const target = list.find((s) => s.id === schoolId);
      if (!target) {
        return res.status(404).json({ error: 'School not found.' });
      }
      const siteCfg = loadServerSiteConfig();
      const allowedLimit = siteCfg.pricing.includedBranches + target.extraBranchesPurchased;
      if (
        siteCfg.pricing.enabled &&
        req.sessionUser!.role !== 'super_admin' &&
        target.branchIds.length >= allowedLimit
      ) {
        return res.status(402).json({
          error: `Branch campus limit (${allowedLimit}) reached. Purchase an extra branch slot first.`,
        });
      }
      const branchName = String(req.body?.name || '').trim().slice(0, 100);
      const city = String(req.body?.city || '').trim().slice(0, 64);
      const regionRaw = String(req.body?.region || target.region) as Region;
      const code =
        String(req.body?.code || `BR-${target.branchIds.length + 1}`)
          .trim()
          .toUpperCase()
          .slice(0, 16) || `BR-${target.branchIds.length + 1}`;
      if (branchName.length < 2 || city.length < 2) {
        return res.status(400).json({ error: 'Provide a valid branch name and city.' });
      }
      const branchId = `br-${Date.now().toString(36)}`;
      const updated = {
        ...target,
        branchIds: [...target.branchIds, branchId],
      };
      saveSchoolsStore(list.map((s) => (s.id === schoolId ? updated : s)));
      return res.status(201).json({
        school: updated,
        branch: {
          id: branchId,
          schoolId,
          code,
          name: branchName,
          region: VALID_REGIONS.has(regionRaw) ? regionRaw : target.region,
          city,
          address: String(req.body?.address || `${city} Campus`).trim().slice(0, 160),
          phone: String(req.body?.phone || target.phone).trim().slice(0, 32),
          principalName: String(req.body?.principalName || target.ownerName).trim().slice(0, 80),
          status: 'active' as const,
          createdAt: new Date().toISOString(),
        },
      });
    }
  );

  // Protected Non-Downloadable Course Video Vault API
  app.get('/api/videos', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ videos: listProtectedVideos() });
  });

  app.post(
    '/api/videos/upload',
    verifySameOriginRequest,
    requireAuth,
    requireAdmin,
    express.raw({
      type: ['video/mp4', 'video/webm', 'video/ogg', 'application/octet-stream'],
      limit: '60mb',
    }),
    (req: AuthedRequest, res) => {
      if (!Buffer.isBuffer(req.body) || req.body.length < 12) {
        return res.status(400).json({ error: 'Select a valid MP4, WebM, or Ogg video file (up to 60 MB).' });
      }
      const rawTitle = String(req.headers['x-video-title'] || 'Protected Course Video');
      const rawCourse = String(req.headers['x-video-course'] || 'Robotics 1');
      let title = rawTitle;
      let courseName = rawCourse;
      try {
        title = decodeURIComponent(rawTitle);
      } catch {
        title = rawTitle;
      }
      try {
        courseName = decodeURIComponent(rawCourse);
      } catch {
        courseName = rawCourse;
      }

      try {
        const video = saveUploadedVideo({
          title,
          courseName,
          uploadedBy: req.sessionUser!.uid,
          buffer: req.body,
          declaredMime: String(req.headers['x-video-mime'] || req.headers['content-type'] || ''),
        });
        return res.status(201).json({ video });
      } catch (err) {
        return res.status(400).json({
          error: err instanceof Error ? err.message : 'Unable to save uploaded video.',
        });
      }
    }
  );

  app.post('/api/videos/token', verifySameOriginRequest, async (req, res) => {
    const videoId = String(req.body?.videoId || '').trim();
    const entry = getProtectedVideo(videoId);
    if (!entry) {
      return res.status(404).json({ error: 'Video module not found.' });
    }
    const filePath = resolveVaultFile(entry);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Protected video file is unavailable.' });
    }

    const actor = await resolveRequestActor(req);
    if (!isSeededVideoId(videoId) && !actor) {
      return res.status(401).json({ error: 'Sign in to stream custom uploaded video courses.' });
    }
    if (req.body?.canViewVideos === false) {
      return res.status(403).json({ error: 'Video access is restricted for your profile.' });
    }

    const viewerUid = actor?.uid || 'preview-viewer';
    const token = signVideoStreamToken(entry.id, viewerUid);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      streamUrl: `/api/videos/stream/${encodeURIComponent(entry.id)}?token=${encodeURIComponent(token)}`,
      mimeType: entry.mimeType,
      title: entry.title,
      noDownload: true,
    });
  });

  app.get('/api/videos/stream/:videoId', (req, res) => {
    const videoId = String(req.params.videoId || '').trim();
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const verified = verifyVideoStreamToken(token, videoId);
    if (!verified) {
      return res.status(403).json({ error: 'Stream token expired or invalid.' });
    }

    const entry = getProtectedVideo(videoId);
    const filePath = entry ? resolveVaultFile(entry) : null;
    if (!entry || !filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Protected video not found.' });
    }

    const stat = fs.statSync(filePath);
    const totalSize = stat.size;

    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'bytes');

    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (!match) {
        res.setHeader('Content-Range', `bytes */${totalSize}`);
        return res.status(416).end();
      }
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const requestedEnd = match[2] ? Number.parseInt(match[2], 10) : Math.min(start + 1024 * 1024 - 1, totalSize - 1);
      const end = Math.min(requestedEnd, totalSize - 1);
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= totalSize) {
        res.setHeader('Content-Range', `bytes */${totalSize}`);
        return res.status(416).end();
      }
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
      res.setHeader('Content-Length', String(end - start + 1));
      const stream = fs.createReadStream(filePath, { start, end });
      res.on('close', () => stream.destroy());
      return stream.pipe(res);
    }

    res.status(200);
    res.setHeader('Content-Length', String(totalSize));
    const stream = fs.createReadStream(filePath);
    res.on('close', () => stream.destroy());
    return stream.pipe(res);
  });

  app.delete('/api/videos/:videoId', verifySameOriginRequest, requireAuth, requireAdmin, (req, res) => {
    const videoId = String(req.params.videoId || '').trim();
    const deleted = deleteProtectedVideo(videoId);
    if (!deleted) {
      return res.status(404).json({ error: 'Uploaded video not found or protected built-in sample.' });
    }
    return res.status(204).end();
  });

  // Role-scoped Gemini Help Assistant (uses server-side GEMINI_API_KEY + gemini-helium free model)
  const assistantAttempts = new Map<string, { count: number; resetAt: number }>();
  function rateLimitAssistant(req: Request, res: Response, next: NextFunction) {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const cfgLimit = loadServerSiteConfig().infrastructure?.apiRateLimitPerMinute;
    const maxPerMinute = typeof cfgLimit === 'number' && cfgLimit >= 30 ? cfgLimit : 120;
    const entry = assistantAttempts.get(key);
    if (!entry || entry.resetAt < now) {
      assistantAttempts.set(key, { count: 1, resetAt: now + 60 * 1000 });
      return next();
    }
    if (entry.count >= maxPerMinute) {
      return res.status(429).json({ error: 'Rate limit exceeded. Please wait a minute before retrying.' });
    }
    entry.count += 1;
    next();
  }

  async function getVerifiedSessionRole(req: Request): Promise<RoleKey | null> {
    const actor = await resolveRequestActor(req);
    return actor ? actor.role : null;
  }

  app.get('/api/assistant/policy', async (req, res) => {
    const verifiedRole = await getVerifiedSessionRole(req);
    const effectiveRole = resolveEffectiveAssistantRole(verifiedRole, req.query.role);
    const policy = ROLE_ASSISTANT_POLICIES[effectiveRole];
    return res.json({
      role: policy.role,
      label: policy.label,
      scopeSummary: policy.scopeSummary,
      starterPrompts: policy.starterPrompts,
    });
  });

  app.post('/api/assistant/chat', rateLimitAssistant, async (req, res) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > 1200) {
      return res.status(400).json({ error: 'Please enter a question under 1,200 characters.' });
    }
    const verifiedRole = await getVerifiedSessionRole(req);
    const effectiveRole = resolveEffectiveAssistantRole(verifiedRole, req.body?.role);
    const history = Array.isArray(req.body?.history)
      ? (req.body.history as AssistantChatTurn[])
      : [];

    const result = await askRoleScopedAssistant({
      role: effectiveRole,
      message,
      history,
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    const policy = ROLE_ASSISTANT_POLICIES[effectiveRole];
    return res.json({
      reply: result.reply,
      blocked: Boolean(result.blocked),
      role: policy.role,
      roleLabel: policy.label,
    });
  });

  // External API Integrations & Webhooks Hub (admin-only, SSRF-guarded, masked secrets)
  app.get('/api/integrations', requireAuth, requireAdmin, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ integrations: listPublicIntegrations() });
  });

  app.post('/api/integrations', verifySameOriginRequest, requireAuth, requireAdmin, (req, res) => {
    const result = createIntegration({
      name: String(req.body?.name || ''),
      kind: (req.body?.kind || 'webhook') as ApiIntegrationKind,
      endpointUrl: String(req.body?.endpointUrl || ''),
      eventTrigger: (req.body?.eventTrigger || 'form_submitted') as ApiIntegrationTrigger,
      authSecret: typeof req.body?.authSecret === 'string' ? req.body.authSecret : undefined,
    });
    if (!result.ok) {
      return res.status(400).json({ error: result.error });
    }
    return res.status(201).json({ integration: result.integration });
  });

  app.patch('/api/integrations/:id', verifySameOriginRequest, requireAuth, requireAdmin, (req, res) => {
    const result = updateIntegration(String(req.params.id || ''), {
      enabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : undefined,
      name: typeof req.body?.name === 'string' ? req.body.name : undefined,
      endpointUrl: typeof req.body?.endpointUrl === 'string' ? req.body.endpointUrl : undefined,
      eventTrigger: req.body?.eventTrigger as ApiIntegrationTrigger | undefined,
      authSecret: typeof req.body?.authSecret === 'string' ? req.body.authSecret : undefined,
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json({ integration: result.integration });
  });

  app.delete('/api/integrations/:id', verifySameOriginRequest, requireAuth, requireAdmin, (req, res) => {
    const deleted = deleteIntegration(String(req.params.id || ''));
    if (!deleted) {
      return res.status(404).json({ error: 'Integration not found.' });
    }
    return res.status(204).end();
  });

  app.post('/api/integrations/:id/test', verifySameOriginRequest, requireAuth, requireAdmin, async (req, res) => {
    const outcome = await testIntegration(String(req.params.id || ''));
    if (!outcome.ok) {
      return res.status(outcome.status).json({ error: outcome.error });
    }
    return res.json({ integration: outcome.integration, statusText: outcome.statusText });
  });

  // Custom Form Submissions & Webhook Triggering
  app.get('/api/forms/submissions', requireAuth, requireAdmin, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ submissions: listFormSubmissions() });
  });

  app.post('/api/forms/submit', verifySameOriginRequest, rateLimitAssistant, async (req, res) => {
    const formId = String(req.body?.formId || '').trim().slice(0, 64);
    const rawAnswers = req.body?.answers;
    if (!formId || !rawAnswers || typeof rawAnswers !== 'object' || Array.isArray(rawAnswers)) {
      return res.status(400).json({ error: 'Invalid form submission payload.' });
    }

    const siteCfg = loadServerSiteConfig();
    const formDef = siteCfg.customForms.find((f) => f.id === formId && f.published);
    const formTitle = formDef?.title || String(req.body?.formTitle || 'Custom Form').trim().slice(0, 100);

    const cleanAnswers: Record<string, string | boolean> = {};
    const entries = Object.entries(rawAnswers as Record<string, unknown>).slice(0, 24);
    for (const [k, v] of entries) {
      const key = String(k).trim().slice(0, 100);
      if (!key) continue;
      if (typeof v === 'boolean') {
        cleanAnswers[key] = v;
      } else {
        cleanAnswers[key] = String(v ?? '').trim().slice(0, 1000);
      }
    }

    if (formDef) {
      for (const field of formDef.fields) {
        if (!field.required) continue;
        const val = cleanAnswers[field.label];
        if (field.type === 'checkbox' ? val !== true : !val || String(val).trim().length === 0) {
          return res.status(400).json({ error: `Please complete required field: ${field.label}` });
        }
      }
    }

    const actor = await resolveRequestActor(req);
    const record: FormSubmissionRecord = {
      id: `fsub-${Date.now().toString(36)}`,
      formId,
      formTitle,
      submittedBy: actor?.displayName || String(req.body?.submittedBy || 'Guest Visitor').slice(0, 80),
      submittedByRole: actor?.role || String(req.body?.submittedByRole || 'visitor').slice(0, 32),
      answers: cleanAnswers,
      createdAt: new Date().toISOString(),
    };

    addFormSubmission(record);
    const webhooksTriggered = await dispatchWebhookEvent('form_submitted', {
      submissionId: record.id,
      formId: record.formId,
      formTitle: record.formTitle,
      submittedBy: record.submittedBy,
      answers: record.answers,
    }).catch(() => 0);

    return res.status(201).json({ submission: record, webhooksTriggered });
  });

  // Admin AI Site & Addon Builder (Free Gemini, OpenCode AI & Kilo AI)
  app.get('/api/ai-builder/providers', requireAuth, requireAdmin, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ providers: getAiBuilderProviderStatuses() });
  });

  app.post(
    '/api/ai-builder/generate',
    verifySameOriginRequest,
    requireAuth,
    requireAdmin,
    rateLimitAssistant,
    async (req, res) => {
      const providerRaw = String(req.body?.provider || 'gemini').toLowerCase();
      const provider: AiBuilderProviderId =
        providerRaw === 'opencode' || providerRaw === 'kilo' ? providerRaw : 'gemini';
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      const focus = (typeof req.body?.focus === 'string' ? req.body.focus : 'auto') as AiFocusArea;
      if (!prompt || prompt.length > 1500) {
        return res.status(400).json({ error: 'Describe the change or addon you want under 1,500 characters.' });
      }

      const siteCfg = loadServerSiteConfig();
      const result = await generateAiSiteEdit({
        provider,
        prompt,
        focus,
        currentBrand: siteCfg.brandName,
        currentHomeTheme: siteCfg.homePage.theme,
      });
      if (!result.ok) {
        return res.status(result.status).json({ error: result.error });
      }
      return res.json({ plan: result.plan });
    }
  );

  // Super Admin Infrastructure Snapshot Export (never includes API secrets or password hashes)
  app.get('/api/admin/infrastructure/export', requireAuth, (req: AuthedRequest, res) => {
    if (req.sessionUser?.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only Super Administrators can export infrastructure snapshots.' });
    }
    const siteCfg = loadServerSiteConfig();
    if (siteCfg.infrastructure && !siteCfg.infrastructure.featureFlags.enableAuditExport) {
      return res.status(403).json({ error: 'Audit & snapshot export is currently disabled in Infrastructure flags.' });
    }
    const schoolsCount = loadSchoolsStore().length;
    const hubAppsCount = getAllHubAppEntries().length;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Disposition', 'attachment; filename="steamhub-infrastructure-snapshot.json"');
    return res.json({
      exportedAt: new Date().toISOString(),
      environmentLabel: siteCfg.infrastructure?.environmentLabel || 'Production',
      schoolsCount,
      hubAppsCount,
      siteConfig: siteCfg,
    });
  });

  // Mount Vite middleware in development, static dist in production
  if (!isProd) {
    // Vite 8 still calls transport.connect() inside @vite/client even when hmr/ws are false.
    // Serve a clean no-WebSocket client shim so the app never logs WebSocket errors behind proxies.
    const NO_WS_VITE_CLIENT = `
export class ErrorOverlay extends HTMLElement {}
export function injectQuery(url, queryToInject) {
  if (!url) return url;
  const sep = url.includes('?') ? '&' : '?';
  return url + sep + queryToInject;
}
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
`.trim();

    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.send(NO_WS_VITE_CLIENT);
    });

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`SteamHub server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SteamHub server:', err);
  process.exit(1);
});
