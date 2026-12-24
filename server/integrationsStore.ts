import fs from 'node:fs';
import path from 'node:path';
import type {
  ApiIntegrationKind,
  ApiIntegrationSummary,
  ApiIntegrationTrigger,
  FormSubmissionRecord,
} from '../src/types/steamhub.ts';

const INTEGRATIONS_PATH = path.resolve(process.cwd(), 'server', 'integrations-config.json');
const FORM_SUBMISSIONS_PATH = path.resolve(process.cwd(), 'server', 'form-submissions.json');

interface StoredIntegration extends ApiIntegrationSummary {
  authSecret?: string;
}

const VALID_KINDS = new Set<ApiIntegrationKind>([
  'webhook',
  'rest_api',
  'whatsapp_cloud',
  'lms_sync',
  'ai_bridge',
]);

const VALID_TRIGGERS = new Set<ApiIntegrationTrigger>([
  'all',
  'form_submitted',
  'user_created',
  'quiz_completed',
  'manual_test',
]);

/** Validates outbound API integration endpoints: strictly public HTTPS only (blocks loopback/private/link-local). */
export function validateOutboundWebhookUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, error: 'Provide an HTTPS endpoint URL.' };
  }
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') {
      return { ok: false, error: 'Only HTTPS integration endpoints are permitted.' };
    }
    if (parsed.username || parsed.password) {
      return { ok: false, error: 'Do not embed credentials directly in the URL.' };
    }
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.startsWith('fe80:') ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('::ffff:') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^0\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return {
        ok: false,
        error: 'Private, loopback, and cloud-metadata addresses are blocked for security.',
      };
    }
    if (!host.includes('.')) {
      return { ok: false, error: 'Endpoint host must be a valid public domain.' };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return { ok: false, error: 'Invalid endpoint URL format.' };
  }
}

function readStoredIntegrations(): StoredIntegration[] {
  try {
    if (!fs.existsSync(INTEGRATIONS_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(INTEGRATIONS_PATH, 'utf8'));
    return Array.isArray(parsed) ? (parsed as StoredIntegration[]) : [];
  } catch {
    return [];
  }
}

function writeStoredIntegrations(list: StoredIntegration[]): void {
  fs.writeFileSync(INTEGRATIONS_PATH, JSON.stringify(list, null, 2), 'utf8');
}

function toPublicSummary(item: StoredIntegration): ApiIntegrationSummary {
  return {
    id: item.id,
    name: item.name,
    kind: item.kind,
    endpointUrl: item.endpointUrl,
    eventTrigger: item.eventTrigger,
    enabled: item.enabled,
    hasAuthSecret: Boolean(item.authSecret && item.authSecret.trim().length > 0),
    lastStatus: item.lastStatus,
    lastTestedAt: item.lastTestedAt,
    createdAt: item.createdAt,
  };
}

export function listPublicIntegrations(): ApiIntegrationSummary[] {
  return readStoredIntegrations().map(toPublicSummary);
}

export function createIntegration(input: {
  name: string;
  kind: ApiIntegrationKind;
  endpointUrl: string;
  eventTrigger: ApiIntegrationTrigger;
  authSecret?: string;
}): { ok: true; integration: ApiIntegrationSummary } | { ok: false; error: string } {
  const name = String(input.name || '').trim().slice(0, 80);
  if (name.length < 2) {
    return { ok: false, error: 'Provide a descriptive integration name.' };
  }
  const urlCheck = validateOutboundWebhookUrl(input.endpointUrl);
  if (!urlCheck.ok) {
    return { ok: false, error: urlCheck.error };
  }
  const kind = VALID_KINDS.has(input.kind) ? input.kind : 'webhook';
  const eventTrigger = VALID_TRIGGERS.has(input.eventTrigger) ? input.eventTrigger : 'form_submitted';
  const list = readStoredIntegrations();
  const created: StoredIntegration = {
    id: `int-${Date.now().toString(36)}`,
    name,
    kind,
    endpointUrl: urlCheck.url,
    eventTrigger,
    enabled: true,
    hasAuthSecret: Boolean(input.authSecret && input.authSecret.trim().length > 0),
    authSecret: input.authSecret ? String(input.authSecret).trim().slice(0, 500) : undefined,
    createdAt: new Date().toISOString(),
  };
  writeStoredIntegrations([created, ...list].slice(0, 30));
  return { ok: true, integration: toPublicSummary(created) };
}

export function updateIntegration(
  id: string,
  patch: {
    enabled?: boolean;
    name?: string;
    endpointUrl?: string;
    eventTrigger?: ApiIntegrationTrigger;
    authSecret?: string;
  }
): { ok: true; integration: ApiIntegrationSummary } | { ok: false; status: number; error: string } {
  const list = readStoredIntegrations();
  const target = list.find((i) => i.id === id);
  if (!target) {
    return { ok: false, status: 404, error: 'Integration not found.' };
  }
  if (typeof patch.enabled === 'boolean') {
    target.enabled = patch.enabled;
  }
  if (typeof patch.name === 'string' && patch.name.trim().length >= 2) {
    target.name = patch.name.trim().slice(0, 80);
  }
  if (typeof patch.endpointUrl === 'string' && patch.endpointUrl.trim()) {
    const urlCheck = validateOutboundWebhookUrl(patch.endpointUrl);
    if (!urlCheck.ok) return { ok: false, status: 400, error: urlCheck.error };
    target.endpointUrl = urlCheck.url;
  }
  if (patch.eventTrigger && VALID_TRIGGERS.has(patch.eventTrigger)) {
    target.eventTrigger = patch.eventTrigger;
  }
  if (typeof patch.authSecret === 'string') {
    target.authSecret = patch.authSecret.trim() ? patch.authSecret.trim().slice(0, 500) : undefined;
    target.hasAuthSecret = Boolean(target.authSecret);
  }
  writeStoredIntegrations(list);
  return { ok: true, integration: toPublicSummary(target) };
}

export function deleteIntegration(id: string): boolean {
  const list = readStoredIntegrations();
  const next = list.filter((i) => i.id !== id);
  if (next.length === list.length) return false;
  writeStoredIntegrations(next);
  return true;
}

async function sendSignedWebhookPayload(
  item: StoredIntegration,
  event: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; statusText: string }> {
  const urlCheck = validateOutboundWebhookUrl(item.endpointUrl);
  if (!urlCheck.ok) {
    return { ok: false, statusText: `Blocked: ${urlCheck.error}` };
  }
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'SteamHub-Webhook/1.0',
      'X-SteamHub-Event': event,
    };
    if (item.authSecret) {
      headers.Authorization = item.authSecret.startsWith('Bearer ')
        ? item.authSecret
        : `Bearer ${item.authSecret}`;
    }
    const resp = await fetch(urlCheck.url, {
      method: 'POST',
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        event,
        sentAt: new Date().toISOString(),
        integration: item.name,
        payload,
      }),
    });
    return {
      ok: resp.ok,
      statusText: `HTTP ${resp.status} ${resp.statusText || ''}`.trim(),
    };
  } catch (err) {
    return {
      ok: false,
      statusText: err instanceof Error ? err.message.slice(0, 120) : 'Request failed',
    };
  }
}

export async function testIntegration(
  id: string
): Promise<{ ok: true; integration: ApiIntegrationSummary; statusText: string } | { ok: false; status: number; error: string }> {
  const list = readStoredIntegrations();
  const target = list.find((i) => i.id === id);
  if (!target) {
    return { ok: false, status: 404, error: 'Integration not found.' };
  }
  const outcome = await sendSignedWebhookPayload(target, 'manual_test', {
    message: 'SteamHub integration connectivity check',
    integrationId: target.id,
  });
  target.lastStatus = outcome.statusText;
  target.lastTestedAt = new Date().toISOString();
  writeStoredIntegrations(list);
  return {
    ok: true,
    integration: toPublicSummary(target),
    statusText: outcome.statusText,
  };
}

export async function dispatchWebhookEvent(
  event: ApiIntegrationTrigger,
  payload: Record<string, unknown>
): Promise<number> {
  const list = readStoredIntegrations();
  const matching = list.filter(
    (i) => i.enabled && (i.eventTrigger === 'all' || i.eventTrigger === event)
  );
  if (matching.length === 0) return 0;

  let dispatched = 0;
  for (const item of matching) {
    const outcome = await sendSignedWebhookPayload(item, event, payload);
    item.lastStatus = outcome.statusText;
    item.lastTestedAt = new Date().toISOString();
    if (outcome.ok) dispatched += 1;
  }
  writeStoredIntegrations(list);
  return dispatched;
}

export function listFormSubmissions(): FormSubmissionRecord[] {
  try {
    if (!fs.existsSync(FORM_SUBMISSIONS_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(FORM_SUBMISSIONS_PATH, 'utf8'));
    return Array.isArray(parsed) ? (parsed as FormSubmissionRecord[]) : [];
  } catch {
    return [];
  }
}

export function addFormSubmission(record: FormSubmissionRecord): FormSubmissionRecord {
  const existing = listFormSubmissions();
  const next = [record, ...existing].slice(0, 300);
  fs.writeFileSync(FORM_SUBMISSIONS_PATH, JSON.stringify(next, null, 2), 'utf8');
  return record;
}
