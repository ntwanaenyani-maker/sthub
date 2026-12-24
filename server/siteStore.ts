import fs from 'node:fs';
import path from 'node:path';
import type {
  AccentThemeKey,
  CustomFormConfig,
  CustomModuleChecklistItem,
  CustomModuleConfig,
  CustomModuleEntry,
  CustomModuleField,
  CustomModuleKpi,
  CustomNavLink,
  CustomPageBlock,
  CustomPageConfig,
  CustomRoleDefinition,
  CustomRuntimeSetting,
  FormFieldConfig,
  FormFieldType,
  InfrastructureModuleConfig,
  InfrastructureModuleKind,
  InfrastructureSettings,
  MultiBranchAdminAccessMode,
  NavSection,
  PlatformSettings,
  PricingTierConfig,
  RoleKey,
} from '../src/types/steamhub.ts';
import { createDefaultSiteConfig } from '../src/data/defaultSiteConfig.ts';

const SITE_CONFIG_PATH = path.resolve(process.cwd(), 'server', 'site-config.json');

const VALID_ACCENTS = new Set<AccentThemeKey>(['cobalt', 'teal', 'amber', 'crimson']);
const VALID_SECTIONS = new Set<NavSection>([
  'home',
  'overview',
  'analytics',
  'branches',
  'school_portal',
  'hub',
  'content',
  'courses',
  'live_classes',
  'attendance',
  'cbse_exams',
  'behaviour',
  'whatsapp_alerts',
  'ai_lessons',
  'finance_accounting',
  'student_portfolio',
  'report_cards',
  'staff_payroll',
  'parent_booking',
  'transport_tracker',
  'canteen_wallet',
  'smart_timetable',
  'digital_library',
  'alumni_mentorship',
  'tutor_marketplace',
  'mobile_app',
  'pages',
  'forms',
  'custom_module',
  'groups',
  'users',
  'meetings',
  'messages',
  'billing',
  'leaderboard',
  'notifications',
  'settings',
  'audit',
  'profile',
]);

const VALID_ROLES = new Set<RoleKey>([
  'super_admin',
  'admin',
  'regional_manager',
  'teacher',
  'learner',
  'parent',
  'billing_officer',
]);

const VALID_FIELD_TYPES = new Set<FormFieldType>([
  'text',
  'email',
  'phone',
  'textarea',
  'select',
  'checkbox',
  'rating',
]);

function isSafeImageSrc(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('/api/media/home/') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/assets/')
  ) {
    return !trimmed.includes('..') && !trimmed.includes('\\');
  }
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 2_100_000;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizeActionTarget(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('#section:')) {
    const sec = trimmed.slice('#section:'.length) as NavSection;
    return VALID_SECTIONS.has(sec) ? trimmed : undefined;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? trimmed.slice(0, 300) : undefined;
  } catch {
    return undefined;
  }
}

function sanitizeAllowedRoles(raw: unknown): 'all' | RoleKey[] {
  if (raw === 'all' || !Array.isArray(raw)) return 'all';
  const filtered = raw.filter((r): r is RoleKey => VALID_ROLES.has(r as RoleKey));
  return filtered.length > 0 ? filtered : 'all';
}

function sanitizeCustomForms(incoming: unknown, fallback: CustomFormConfig[]): CustomFormConfig[] {
  if (!Array.isArray(incoming)) return fallback;
  return incoming.slice(0, 20).map((f, idx) => {
    const fields: FormFieldConfig[] = Array.isArray(f?.fields)
      ? f.fields.slice(0, 20).map((fld: Partial<FormFieldConfig>, fIdx: number) => ({
          id: String(fld?.id || `fld-${idx}-${fIdx}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || `fld-${fIdx}`,
          label: String(fld?.label || 'Field').trim().slice(0, 100),
          type: VALID_FIELD_TYPES.has(fld?.type as FormFieldType)
            ? (fld.type as FormFieldType)
            : 'text',
          required: Boolean(fld?.required),
          placeholder: fld?.placeholder ? String(fld.placeholder).trim().slice(0, 120) : undefined,
          options: Array.isArray(fld?.options)
            ? fld.options.map((o) => String(o).trim().slice(0, 80)).filter(Boolean).slice(0, 16)
            : undefined,
        }))
      : [];
    return {
      id:
        String(f?.id || `form-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) ||
        `form-${idx + 1}`,
      title: String(f?.title || 'Untitled Form').trim().slice(0, 100),
      description: String(f?.description || '').trim().slice(0, 320),
      submitLabel: String(f?.submitLabel || 'Submit').trim().slice(0, 48),
      successMessage: String(f?.successMessage || 'Submission recorded.').trim().slice(0, 240),
      published: f?.published !== false,
      sendToWhatsApp: Boolean(f?.sendToWhatsApp),
      fields,
      updatedAt: new Date().toISOString(),
    };
  });
}

function sanitizeCustomPages(incoming: unknown, fallback: CustomPageConfig[]): CustomPageConfig[] {
  if (!Array.isArray(incoming)) return fallback;
  return incoming.slice(0, 24).map((p, idx) => {
    const blocks: CustomPageBlock[] = Array.isArray(p?.blocks)
      ? p.blocks.slice(0, 16).map((b: Partial<CustomPageBlock>, bIdx: number) => ({
          id: String(b?.id || `blk-${idx}-${bIdx}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || `blk-${bIdx}`,
          kind: ['hero', 'text', 'callout', 'faq', 'links', 'form'].includes(String(b?.kind))
            ? (b.kind as CustomPageBlock['kind'])
            : 'text',
          title: String(b?.title || '').trim().slice(0, 120),
          body: String(b?.body || '').trim().slice(0, 1200),
          items: Array.isArray(b?.items)
            ? b.items.slice(0, 12).map((it) => ({
                label: String(it?.label || '').trim().slice(0, 140),
                value:
                  b?.kind === 'links'
                    ? sanitizeActionTarget(it?.value) || '#section:overview'
                    : String(it?.value || '').trim().slice(0, 600),
              }))
            : undefined,
          formId: b?.formId ? String(b.formId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) : undefined,
          ctaLabel: b?.ctaLabel ? String(b.ctaLabel).trim().slice(0, 50) : undefined,
          ctaTarget: sanitizeActionTarget(b?.ctaTarget),
        }))
      : [];
    const slugRaw = String(p?.slug || `page-${idx + 1}`)
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    return {
      id:
        String(p?.id || `page-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) ||
        `page-${idx + 1}`,
      slug: slugRaw || `page-${idx + 1}`,
      title: String(p?.title || 'Untitled Page').trim().slice(0, 100),
      subtitle: String(p?.subtitle || '').trim().slice(0, 240),
      navLabel: String(p?.navLabel || p?.title || 'Custom Page').trim().slice(0, 32),
      published: p?.published !== false,
      showInSidebar: Boolean(p?.showInSidebar),
      allowedRoles: sanitizeAllowedRoles(p?.allowedRoles),
      blocks,
      updatedAt: new Date().toISOString(),
    };
  });
}

const BASE_ROLES = new Set<Exclude<RoleKey, 'super_admin'>>([
  'admin',
  'regional_manager',
  'teacher',
  'learner',
  'parent',
  'billing_officer',
]);

function sanitizeCustomRoles(incoming: unknown): CustomRoleDefinition[] {
  if (!Array.isArray(incoming)) return [];
  const seenIds = new Set<string>();
  const out: CustomRoleDefinition[] = [];
  for (let idx = 0; idx < incoming.length && out.length < 24; idx++) {
    const raw = incoming[idx] as Partial<CustomRoleDefinition> | undefined;
    if (!raw || typeof raw !== 'object') continue;
    const rawId = String(raw.id || `role-custom-${idx + 1}`)
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    if (!rawId || seenIds.has(rawId)) continue;
    seenIds.add(rawId);

    const name = String(raw.name || '').trim().slice(0, 64);
    if (!name) continue;
    const baseRole = BASE_ROLES.has(raw.baseRole as Exclude<RoleKey, 'super_admin'>)
      ? (raw.baseRole as Exclude<RoleKey, 'super_admin'>)
      : 'teacher';
    const rawSections = Array.isArray(raw.allowedSections) ? raw.allowedSections : [];
    const allowedSections = Array.from(
      new Set(
        rawSections.filter(
          (sec): sec is NavSection =>
            VALID_SECTIONS.has(sec as NavSection) &&
            (baseRole === 'admin' || !['settings', 'audit', 'branches', 'school_portal'].includes(sec))
        )
      )
    );
    if (!allowedSections.includes('home')) allowedSections.unshift('home');
    if (!allowedSections.includes('profile')) allowedSections.push('profile');

    const permissions = Array.isArray(raw.permissions)
      ? raw.permissions
          .map((p) => String(p).trim().slice(0, 60))
          .filter((p) => p && p !== '*')
          .slice(0, 24)
      : [];

    const recommendationsApplied = Array.isArray(raw.recommendationsApplied)
      ? raw.recommendationsApplied.map((r) => String(r).trim().slice(0, 80)).filter(Boolean).slice(0, 12)
      : [];

    out.push({
      id: rawId,
      name,
      description: String(raw.description || '').trim().slice(0, 240),
      baseRole,
      allowedSections,
      permissions,
      canViewVideos: raw.canViewVideos !== false,
      canUseAssistant: raw.canUseAssistant !== false,
      canSaveOffline: raw.canSaveOffline !== false,
      canEditProfile: raw.canEditProfile !== false,
      requireTwoFactor: Boolean(raw.requireTwoFactor),
      auditTagged: Boolean(raw.auditTagged),
      recommendationsApplied,
      createdAt: String(raw.createdAt || new Date().toISOString()).slice(0, 40),
      updatedAt: new Date().toISOString(),
    });
  }
  return out;
}

const VALID_INFRA_KINDS = new Set<InfrastructureModuleKind>([
  'cdn_cache',
  'backup_snapshot',
  'sso_bridge',
  'domain_routing',
  'webhook_retry',
  'waf_rate_limit',
  'audit_archiver',
  'realtime_sync',
  'custom',
]);

const VALID_CURRENCIES = new Set<InfrastructureSettings['currencyCode']>([
  'ZAR',
  'USD',
  'EUR',
  'GBP',
]);

const VALID_SETTING_CATS = new Set<CustomRuntimeSetting['category']>([
  'Infrastructure',
  'Compliance',
  'Operations',
  'Feature',
]);

const VALID_MODULE_CATS = new Set<CustomModuleConfig['category']>([
  'Operations',
  'Infrastructure',
  'Learning',
  'Security',
  'Finance',
  'Community',
]);

const VALID_MODULE_TYPES = new Set<CustomModuleConfig['moduleType']>([
  'tracker',
  'checklist',
  'directory',
  'metrics_hub',
]);

const VALID_MODULE_FIELD_TYPES = new Set<CustomModuleField['type']>([
  'text',
  'number',
  'select',
  'date',
]);

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizeInfrastructure(
  incoming: Partial<InfrastructureSettings> | undefined,
  fallback: InfrastructureSettings
): InfrastructureSettings {
  if (!incoming || typeof incoming !== 'object') return fallback;
  const ff = incoming.featureFlags || fallback.featureFlags;

  const customNavLinks: CustomNavLink[] = Array.isArray(incoming.customNavLinks)
    ? incoming.customNavLinks
        .slice(0, 12)
        .map((lnk, idx) => {
          const target = sanitizeActionTarget(lnk?.target);
          const label = String(lnk?.label || '').trim().slice(0, 40);
          if (!target || !label) return null;
          return {
            id:
              String(lnk?.id || `nav-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) ||
              `nav-${idx + 1}`,
            label,
            target,
            allowedRoles: sanitizeAllowedRoles(lnk?.allowedRoles),
          };
        })
        .filter((x): x is CustomNavLink => x !== null)
    : fallback.customNavLinks;

  const customSettings: CustomRuntimeSetting[] = Array.isArray(incoming.customSettings)
    ? incoming.customSettings
        .slice(0, 30)
        .map((st, idx) => {
          const key = String(st?.key || '')
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9_]/g, '_')
            .slice(0, 64);
          const label = String(st?.label || '').trim().slice(0, 80);
          if (!key || !label) return null;
          return {
            id:
              String(st?.id || `cfg-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) ||
              `cfg-${idx + 1}`,
            key,
            label,
            value: String(st?.value ?? '').trim().slice(0, 240),
            category: VALID_SETTING_CATS.has(st?.category as CustomRuntimeSetting['category'])
              ? (st!.category as CustomRuntimeSetting['category'])
              : 'Infrastructure',
          };
        })
        .filter((x): x is CustomRuntimeSetting => x !== null)
    : fallback.customSettings;

  const infrastructureModules: InfrastructureModuleConfig[] = Array.isArray(
    incoming.infrastructureModules
  )
    ? (() => {
        const sanitized = incoming.infrastructureModules
          .slice(0, 24)
          .map((m, idx): InfrastructureModuleConfig | null => {
            const name = String(m?.name || '').trim().slice(0, 80);
            if (!name) return null;
            return {
              id:
                String(m?.id || `infra-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) ||
                `infra-${idx + 1}`,
              name,
              description: String(m?.description || '').trim().slice(0, 240),
              kind: VALID_INFRA_KINDS.has(m?.kind as InfrastructureModuleKind)
                ? (m!.kind as InfrastructureModuleKind)
                : 'custom',
              enabled: typeof m?.enabled === 'boolean' ? m.enabled : true,
              builtin: Boolean(m?.builtin),
              regionScope: String(m?.regionScope || 'All Regional Hubs').trim().slice(0, 60),
              configNotes: m?.configNotes ? String(m.configNotes).trim().slice(0, 120) : undefined,
            };
          })
          .filter((x): x is InfrastructureModuleConfig => x !== null);
        const existingIds = new Set(sanitized.map((m) => m.id));
        const missingBuiltins = fallback.infrastructureModules.filter((b) => !existingIds.has(b.id));
        return [...sanitized, ...missingBuiltins];
      })()
    : fallback.infrastructureModules;

  return {
    environmentLabel:
      String(incoming.environmentLabel || fallback.environmentLabel).trim().slice(0, 64) ||
      fallback.environmentLabel,
    defaultTimezone:
      String(incoming.defaultTimezone || fallback.defaultTimezone).trim().slice(0, 64) ||
      fallback.defaultTimezone,
    defaultLocale:
      String(incoming.defaultLocale || fallback.defaultLocale).trim().slice(0, 20) ||
      fallback.defaultLocale,
    currencyCode: VALID_CURRENCIES.has(incoming.currencyCode as InfrastructureSettings['currencyCode'])
      ? (incoming.currencyCode as InfrastructureSettings['currencyCode'])
      : fallback.currencyCode,
    maxUploadSizeMb: clampInt(incoming.maxUploadSizeMb, 5, 250, fallback.maxUploadSizeMb),
    apiRateLimitPerMinute: clampInt(
      incoming.apiRateLimitPerMinute,
      30,
      2000,
      fallback.apiRateLimitPerMinute
    ),
    mediaCacheTtlSeconds: clampInt(
      incoming.mediaCacheTtlSeconds,
      60,
      86400,
      fallback.mediaCacheTtlSeconds
    ),
    auditLogRetentionDays: clampInt(
      incoming.auditLogRetentionDays,
      30,
      3650,
      fallback.auditLogRetentionDays
    ),
    backupFrequency:
      incoming.backupFrequency === 'weekly' || incoming.backupFrequency === 'manual'
        ? incoming.backupFrequency
        : 'daily',
    featureFlags: {
      enablePublicPortal:
        typeof ff?.enablePublicPortal === 'boolean'
          ? ff.enablePublicPortal
          : fallback.featureFlags.enablePublicPortal,
      enableApiAccess:
        typeof ff?.enableApiAccess === 'boolean'
          ? ff.enableApiAccess
          : fallback.featureFlags.enableApiAccess,
      enableCustomModules:
        typeof ff?.enableCustomModules === 'boolean'
          ? ff.enableCustomModules
          : fallback.featureFlags.enableCustomModules,
      enableAuditExport:
        typeof ff?.enableAuditExport === 'boolean'
          ? ff.enableAuditExport
          : fallback.featureFlags.enableAuditExport,
      enableWebhookRetries:
        typeof ff?.enableWebhookRetries === 'boolean'
          ? ff.enableWebhookRetries
          : fallback.featureFlags.enableWebhookRetries,
      readOnlyMaintenanceMode:
        typeof ff?.readOnlyMaintenanceMode === 'boolean'
          ? ff.readOnlyMaintenanceMode
          : fallback.featureFlags.readOnlyMaintenanceMode,
    },
    customNavLinks,
    customSettings,
    infrastructureModules,
  };
}

function sanitizeCustomModules(
  incoming: unknown,
  fallback: CustomModuleConfig[]
): CustomModuleConfig[] {
  if (!Array.isArray(incoming)) return fallback;
  const out: CustomModuleConfig[] = [];
  const seenIds = new Set<string>();
  for (let idx = 0; idx < incoming.length && out.length < 20; idx++) {
    const raw = incoming[idx] as Partial<CustomModuleConfig> | undefined;
    if (!raw || typeof raw !== 'object') continue;
    const name = String(raw.name || '').trim().slice(0, 80);
    if (!name) continue;
    const id =
      String(raw.id || `mod-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) ||
      `mod-${idx + 1}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const slug =
      String(raw.slug || name)
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48) || id;

    const kpis: CustomModuleKpi[] = Array.isArray(raw.kpis)
      ? raw.kpis
          .slice(0, 4)
          .map((k) => ({
            label: String(k?.label || '').trim().slice(0, 48),
            value: String(k?.value || '0').trim().slice(0, 24),
            hint: k?.hint ? String(k.hint).trim().slice(0, 60) : undefined,
          }))
          .filter((k) => k.label)
      : [];

    const checklistItems: CustomModuleChecklistItem[] = Array.isArray(raw.checklistItems)
      ? raw.checklistItems
          .slice(0, 12)
          .map((c, cIdx) => ({
            id:
              String(c?.id || `chk-${cIdx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) ||
              `chk-${cIdx + 1}`,
            label: String(c?.label || '').trim().slice(0, 140),
            completed: Boolean(c?.completed),
            owner: c?.owner ? String(c.owner).trim().slice(0, 40) : undefined,
          }))
          .filter((c) => c.label)
      : [];

    const fields: CustomModuleField[] = Array.isArray(raw.fields)
      ? raw.fields
          .slice(0, 8)
          .map((f, fIdx): CustomModuleField | null => {
            const type = VALID_MODULE_FIELD_TYPES.has(f?.type as CustomModuleField['type'])
              ? (f!.type as CustomModuleField['type'])
              : 'text';
            const label = String(f?.label || '').trim().slice(0, 60);
            if (!label) return null;
            return {
              id:
                String(f?.id || `mf-${fIdx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) ||
                `mf-${fIdx + 1}`,
              label,
              type,
              required: Boolean(f?.required),
              options:
                type === 'select' && Array.isArray(f?.options)
                  ? f.options.map((o) => String(o).trim().slice(0, 50)).filter(Boolean).slice(0, 10)
                  : undefined,
            };
          })
          .filter((x): x is CustomModuleField => x !== null)
      : [];

    const seedEntries: CustomModuleEntry[] = Array.isArray(raw.seedEntries)
      ? raw.seedEntries.slice(0, 20).map((en, eIdx) => {
          const cleanVals: Record<string, string> = {};
          if (en?.values && typeof en.values === 'object') {
            for (const [k, v] of Object.entries(en.values).slice(0, 10)) {
              const key = String(k).trim().slice(0, 60);
              if (key) cleanVals[key] = String(v ?? '').trim().slice(0, 200);
            }
          }
          return {
            id:
              String(en?.id || `ent-${eIdx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) ||
              `ent-${eIdx + 1}`,
            createdAt: String(en?.createdAt || new Date().toISOString()).slice(0, 40),
            status:
              en?.status === 'Pending' || en?.status === 'Completed' ? en.status : 'Active',
            values: cleanVals,
          };
        })
      : [];

    const quickActions = Array.isArray(raw.quickActions)
      ? raw.quickActions
          .slice(0, 4)
          .map((qa) => {
            const target = sanitizeActionTarget(qa?.target);
            const label = String(qa?.label || '').trim().slice(0, 48);
            if (!target || !label) return null;
            return { label, target };
          })
          .filter((x): x is { label: string; target: string } => x !== null)
      : undefined;

    out.push({
      id,
      slug,
      name,
      navLabel: String(raw.navLabel || name).trim().slice(0, 32),
      description: String(raw.description || '').trim().slice(0, 280),
      category: VALID_MODULE_CATS.has(raw.category as CustomModuleConfig['category'])
        ? (raw.category as CustomModuleConfig['category'])
        : 'Operations',
      moduleType: VALID_MODULE_TYPES.has(raw.moduleType as CustomModuleConfig['moduleType'])
        ? (raw.moduleType as CustomModuleConfig['moduleType'])
        : 'tracker',
      enabled: raw.enabled !== false,
      showInSidebar: raw.showInSidebar !== false,
      allowedRoles: sanitizeAllowedRoles(raw.allowedRoles),
      kpis,
      checklistItems,
      fields,
      seedEntries,
      quickActions,
      updatedAt: new Date().toISOString(),
    });
  }
  return out;
}

export function sanitizePlatformSettings(incoming: Partial<PlatformSettings>): PlatformSettings {
  const base = createDefaultSiteConfig();
  const sec = incoming.security || base.security;
  const hp = incoming.homePage || base.homePage;
  const lp = incoming.loginPage || base.loginPage;
  const wa = incoming.whatsapp || base.whatsapp;

  return {
    brandName: String(incoming.brandName || base.brandName).trim().slice(0, 60) || base.brandName,
    brandLogoUrl: isSafeImageSrc(String(incoming.brandLogoUrl || ''))
      ? String(incoming.brandLogoUrl)
      : base.brandLogoUrl,
    organizationTagline:
      String(incoming.organizationTagline || base.organizationTagline).trim().slice(0, 100) ||
      base.organizationTagline,
    accentColor: VALID_ACCENTS.has(incoming.accentColor as AccentThemeKey)
      ? (incoming.accentColor as AccentThemeKey)
      : base.accentColor,
    defaultColorMode: incoming.defaultColorMode === 'dark' ? 'dark' : 'light',
    supportEmail: String(incoming.supportEmail || base.supportEmail).trim().slice(0, 160),
    maintenanceBannerEnabled: Boolean(incoming.maintenanceBannerEnabled),
    maintenanceBannerText: String(incoming.maintenanceBannerText || base.maintenanceBannerText)
      .trim()
      .slice(0, 240),
    onboardingChecklistEnabled:
      typeof incoming.onboardingChecklistEnabled === 'boolean'
        ? incoming.onboardingChecklistEnabled
        : base.onboardingChecklistEnabled,
    quickSupportLinksEnabled:
      typeof incoming.quickSupportLinksEnabled === 'boolean'
        ? incoming.quickSupportLinksEnabled
        : base.quickSupportLinksEnabled,
    allowInAppRolePreview:
      typeof incoming.allowInAppRolePreview === 'boolean'
        ? incoming.allowInAppRolePreview
        : base.allowInAppRolePreview,
    customCourses: Array.isArray(incoming.customCourses)
      ? incoming.customCourses
          .map((c) => String(c).trim().slice(0, 80))
          .filter(Boolean)
          .slice(0, 24)
      : base.customCourses,
    customRegions: Array.isArray(incoming.customRegions)
      ? (() => {
          const clean = Array.from(
            new Set(
              incoming.customRegions
                .map((r) => String(r).trim().slice(0, 64))
                .filter((r) => r && r !== 'All Regions')
            )
          ).slice(0, 48);
          return clean.length > 0 ? clean : base.customRegions;
        })()
      : base.customRegions,
    customRoles: sanitizeCustomRoles(incoming.customRoles),
    security: {
      screenshotProtection:
        typeof sec.screenshotProtection === 'boolean'
          ? sec.screenshotProtection
          : base.security.screenshotProtection,
      blurOnAppSwitch:
        typeof sec.blurOnAppSwitch === 'boolean'
          ? sec.blurOnAppSwitch
          : base.security.blurOnAppSwitch,
      blockContextMenuAndSelection:
        typeof sec.blockContextMenuAndSelection === 'boolean'
          ? sec.blockContextMenuAndSelection
          : base.security.blockContextMenuAndSelection,
      watermarkVideosAndPages:
        typeof sec.watermarkVideosAndPages === 'boolean'
          ? sec.watermarkVideosAndPages
          : base.security.watermarkVideosAndPages,
      blockPrinting:
        typeof sec.blockPrinting === 'boolean'
          ? sec.blockPrinting
          : base.security.blockPrinting,
      sessionTimeoutMinutes:
        typeof sec.sessionTimeoutMinutes === 'number' &&
        sec.sessionTimeoutMinutes >= 5 &&
        sec.sessionTimeoutMinutes <= 1440
          ? Math.round(sec.sessionTimeoutMinutes)
          : base.security.sessionTimeoutMinutes,
    },
    twoFactor: {
      enforcement:
        incoming.twoFactor?.enforcement === 'all_roles' ||
        incoming.twoFactor?.enforcement === 'staff_and_admin'
          ? incoming.twoFactor.enforcement
          : 'optional',
      allowTotp:
        typeof incoming.twoFactor?.allowTotp === 'boolean'
          ? incoming.twoFactor.allowTotp
          : base.twoFactor.allowTotp,
      allowEmailOtp:
        typeof incoming.twoFactor?.allowEmailOtp === 'boolean'
          ? incoming.twoFactor.allowEmailOtp
          : base.twoFactor.allowEmailOtp,
      issuerName:
        String(incoming.twoFactor?.issuerName || base.twoFactor.issuerName)
          .trim()
          .slice(0, 40) || base.twoFactor.issuerName,
    },
    pricing: (() => {
      const pr = incoming.pricing || base.pricing;
      const clampPrice = (v: unknown, fb: number) => {
        const n = Number(v);
        return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? Math.round(n) : fb;
      };
      const incBranches = Number(pr.includedBranches);
      const trialDays = Number(pr.trialDays);
      const accessMode: MultiBranchAdminAccessMode =
        pr.multiBranchAdminAccess === 'super_admin_only' || pr.multiBranchAdminAccess === 'all_admins'
          ? pr.multiBranchAdminAccess
          : 'tier_or_paid';
      const defaultTiers = base.pricing.tiers || [];
      const tiers: PricingTierConfig[] = Array.isArray(pr.tiers) && pr.tiers.length > 0
        ? pr.tiers.slice(0, 12).map((t, idx) => ({
            id: String(t?.id || `tier-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || `tier-${idx + 1}`,
            name: String(t?.name || `Plan ${idx + 1}`).trim().slice(0, 64),
            description: t?.description ? String(t.description).trim().slice(0, 200) : undefined,
            monthlyPriceZar: clampPrice(t?.monthlyPriceZar, 1499),
            annualPriceZar: clampPrice(t?.annualPriceZar, 14990),
            includedBranches: clampInt(t?.includedBranches, 1, 200, 1),
            maxRegionsPerBranch: clampInt(t?.maxRegionsPerBranch, 1, 50, 1),
            allowMultiBranchAdmin: Boolean(t?.allowMultiBranchAdmin),
            allowMultiRegionBranches: Boolean(t?.allowMultiRegionBranches),
            includedAddonIds: Array.isArray(t?.includedAddonIds)
              ? t.includedAddonIds.map((id) => String(id).trim().slice(0, 64)).filter(Boolean).slice(0, 40)
              : [],
          }))
        : defaultTiers;
      return {
        enabled: typeof pr.enabled === 'boolean' ? pr.enabled : base.pricing.enabled,
        currency: 'ZAR' as const,
        defaultBillingCycle: pr.defaultBillingCycle === 'annual' ? 'annual' : 'monthly',
        baseSystemPriceMonthlyZar: clampPrice(
          pr.baseSystemPriceMonthlyZar,
          base.pricing.baseSystemPriceMonthlyZar
        ),
        baseSystemPriceAnnualZar: clampPrice(
          pr.baseSystemPriceAnnualZar,
          base.pricing.baseSystemPriceAnnualZar
        ),
        perBranchPriceMonthlyZar: clampPrice(
          pr.perBranchPriceMonthlyZar,
          base.pricing.perBranchPriceMonthlyZar
        ),
        perBranchPriceAnnualZar: clampPrice(
          pr.perBranchPriceAnnualZar,
          base.pricing.perBranchPriceAnnualZar
        ),
        perRegionPriceMonthlyZar: clampPrice(
          pr.perRegionPriceMonthlyZar,
          base.pricing.perRegionPriceMonthlyZar ?? 199
        ),
        perRegionPriceAnnualZar: clampPrice(
          pr.perRegionPriceAnnualZar,
          base.pricing.perRegionPriceAnnualZar ?? 1990
        ),
        includedBranches:
          Number.isFinite(incBranches) && incBranches >= 1 && incBranches <= 100
            ? Math.round(incBranches)
            : base.pricing.includedBranches,
        trialDays:
          Number.isFinite(trialDays) && trialDays >= 0 && trialDays <= 90
            ? Math.round(trialDays)
            : base.pricing.trialDays,
        allowSchoolSelfSignup:
          typeof pr.allowSchoolSelfSignup === 'boolean'
            ? pr.allowSchoolSelfSignup
            : base.pricing.allowSchoolSelfSignup,
        paymentGatewayLabel:
          String(pr.paymentGatewayLabel || base.pricing.paymentGatewayLabel)
            .trim()
            .slice(0, 80) || base.pricing.paymentGatewayLabel,
        multiBranchAdminAccess: accessMode,
        multiBranchMinTierId: String(pr.multiBranchMinTierId || base.pricing.multiBranchMinTierId || 'tier-growth').slice(0, 48),
        tiers,
      };
    })(),
    infrastructure: sanitizeInfrastructure(incoming.infrastructure, base.infrastructure!),
    customModules: sanitizeCustomModules(incoming.customModules, base.customModules || []),
    homePage: {
      theme:
        hp.theme === 'midnight'
          ? 'midnight'
          : hp.theme === 'flagship_landing'
          ? 'flagship_landing'
          : 'editorial',
      eyebrow: String(hp.eyebrow || base.homePage.eyebrow).trim().slice(0, 60),
      headline: String(hp.headline || base.homePage.headline).trim().slice(0, 160),
      subheadline: String(hp.subheadline || base.homePage.subheadline).trim().slice(0, 400),
      primaryCtaLabel: String(hp.primaryCtaLabel || base.homePage.primaryCtaLabel)
        .trim()
        .slice(0, 40),
      primaryCtaTarget: VALID_SECTIONS.has(hp.primaryCtaTarget) ? hp.primaryCtaTarget : 'hub',
      secondaryCtaLabel: String(hp.secondaryCtaLabel || base.homePage.secondaryCtaLabel)
        .trim()
        .slice(0, 40),
      secondaryCtaTarget: VALID_SECTIONS.has(hp.secondaryCtaTarget)
        ? hp.secondaryCtaTarget
        : 'content',
      heroImageUrl: isSafeImageSrc(String(hp.heroImageUrl || ''))
        ? String(hp.heroImageUrl)
        : base.homePage.heroImageUrl,
      editorialThemeImageUrl:
        hp.editorialThemeImageUrl && isSafeImageSrc(String(hp.editorialThemeImageUrl))
          ? String(hp.editorialThemeImageUrl)
          : undefined,
      midnightThemeImageUrl:
        hp.midnightThemeImageUrl && isSafeImageSrc(String(hp.midnightThemeImageUrl))
          ? String(hp.midnightThemeImageUrl)
          : undefined,
      flagshipThemeImageUrl:
        hp.flagshipThemeImageUrl && isSafeImageSrc(String(hp.flagshipThemeImageUrl))
          ? String(hp.flagshipThemeImageUrl)
          : undefined,
      heroImageCaption: String(hp.heroImageCaption ?? base.homePage.heroImageCaption ?? '')
        .trim()
        .slice(0, 120),
      heroImageBadge: String(hp.heroImageBadge ?? base.homePage.heroImageBadge ?? '')
        .trim()
        .slice(0, 60),
      sectionsHeading: String(hp.sectionsHeading ?? base.homePage.sectionsHeading ?? '')
        .trim()
        .slice(0, 100),
      sectionsCountSuffix: String(hp.sectionsCountSuffix ?? base.homePage.sectionsCountSuffix ?? '')
        .trim()
        .slice(0, 40),
      videosHeading: String(hp.videosHeading ?? base.homePage.videosHeading ?? '')
        .trim()
        .slice(0, 100),
      videosSubheading: String(hp.videosSubheading ?? base.homePage.videosSubheading ?? '')
        .trim()
        .slice(0, 240),
      videosCtaLabel: String(hp.videosCtaLabel ?? base.homePage.videosCtaLabel ?? '')
        .trim()
        .slice(0, 50),
      stats: Array.isArray(hp.stats)
        ? hp.stats.slice(0, 6).map((st) => ({
            label: String(st?.label || '').trim().slice(0, 50),
            value: String(st?.value || '').trim().slice(0, 20),
          }))
        : base.homePage.stats,
      sections: Array.isArray(hp.sections)
        ? hp.sections.slice(0, 12).map((s) => ({
            id: String(s?.id || `hs-${Date.now()}`).slice(0, 60),
            kind: ['highlight', 'announcement', 'video_spotlight', 'callout'].includes(s?.kind)
              ? s.kind
              : 'highlight',
            title: String(s?.title || '').trim().slice(0, 120),
            body: String(s?.body || '').trim().slice(0, 500),
            badge: String(s?.badge || '').trim().slice(0, 40),
            ctaLabel: s?.ctaLabel ? String(s.ctaLabel).trim().slice(0, 40) : undefined,
            ctaTarget:
              s?.ctaTarget && VALID_SECTIONS.has(s.ctaTarget) ? s.ctaTarget : undefined,
            visible: s?.visible !== false,
          }))
        : base.homePage.sections,
      footerNote: String(hp.footerNote ?? base.homePage.footerNote).trim().slice(0, 180),
      footerSupportText: String(hp.footerSupportText ?? base.homePage.footerSupportText ?? '')
        .trim()
        .slice(0, 140),
      showPublicLandingBeforeLogin:
        typeof hp.showPublicLandingBeforeLogin === 'boolean'
          ? hp.showPublicLandingBeforeLogin
          : base.homePage.showPublicLandingBeforeLogin,
      signInButtonLabel: String(hp.signInButtonLabel ?? base.homePage.signInButtonLabel ?? 'Sign In')
        .trim()
        .slice(0, 32),
      signUpButtonLabel: String(hp.signUpButtonLabel ?? base.homePage.signUpButtonLabel ?? 'Sign Up')
        .trim()
        .slice(0, 32),
      headerMenus: Array.isArray(hp.headerMenus)
        ? hp.headerMenus.slice(0, 8).map((m, idx) => ({
            id: String(m?.id || `hm-${idx + 1}`).slice(0, 48),
            label: String(m?.label || '').trim().slice(0, 32),
            target: String(m?.target || '#features').trim().slice(0, 120),
          })).filter((m) => m.label)
        : base.homePage.headerMenus,
      heroSlides: Array.isArray(hp.heroSlides)
        ? hp.heroSlides.slice(0, 8).map((sl, idx) => ({
            id: String(sl?.id || `hslide-${idx + 1}`).slice(0, 48),
            eyebrow: String(sl?.eyebrow || '').trim().slice(0, 60),
            headline: String(sl?.headline || '').trim().slice(0, 160),
            subheadline: String(sl?.subheadline || '').trim().slice(0, 400),
            imageUrl: isSafeImageSrc(String(sl?.imageUrl || ''))
              ? String(sl.imageUrl)
              : base.homePage.heroImageUrl,
            caption: sl?.caption ? String(sl.caption).trim().slice(0, 120) : undefined,
            badge: sl?.badge ? String(sl.badge).trim().slice(0, 60) : undefined,
            ctaLabel: sl?.ctaLabel ? String(sl.ctaLabel).trim().slice(0, 40) : undefined,
            ctaTarget: sl?.ctaTarget ? String(sl.ctaTarget).trim().slice(0, 80) : undefined,
          })).filter((sl) => sl.headline)
        : base.homePage.heroSlides,
      carouselAutoPlay:
        typeof hp.carouselAutoPlay === 'boolean'
          ? hp.carouselAutoPlay
          : base.homePage.carouselAutoPlay ?? true,
      featuresHeading: String(hp.featuresHeading ?? base.homePage.featuresHeading ?? '')
        .trim()
        .slice(0, 100),
      featuresSubheading: String(hp.featuresSubheading ?? base.homePage.featuresSubheading ?? '')
        .trim()
        .slice(0, 240),
      features: Array.isArray(hp.features)
        ? hp.features.slice(0, 12).map((ft, idx) => ({
            id: String(ft?.id || `ft-${idx + 1}`).slice(0, 48),
            badge: String(ft?.badge || '').trim().slice(0, 40),
            title: String(ft?.title || '').trim().slice(0, 80),
            description: String(ft?.description || '').trim().slice(0, 320),
            iconKey: ['sparkles', 'shield', 'code', 'users', 'video', 'award'].includes(String(ft?.iconKey))
              ? ft.iconKey
              : 'sparkles',
          })).filter((ft) => ft.title)
        : base.homePage.features,
      carouselHeading: String(hp.carouselHeading ?? base.homePage.carouselHeading ?? '')
        .trim()
        .slice(0, 100),
      carouselSubheading: String(hp.carouselSubheading ?? base.homePage.carouselSubheading ?? '')
        .trim()
        .slice(0, 240),
      carouselSlides: Array.isArray(hp.carouselSlides)
        ? hp.carouselSlides.slice(0, 10).map((cs, idx) => ({
            id: String(cs?.id || `cs-${idx + 1}`).slice(0, 48),
            imageUrl: isSafeImageSrc(String(cs?.imageUrl || ''))
              ? String(cs.imageUrl)
              : base.homePage.heroImageUrl,
            title: String(cs?.title || '').trim().slice(0, 80),
            caption: String(cs?.caption || '').trim().slice(0, 240),
            badge: cs?.badge ? String(cs.badge).trim().slice(0, 40) : undefined,
          })).filter((cs) => cs.title)
        : base.homePage.carouselSlides,
      factsHeading: String(hp.factsHeading ?? base.homePage.factsHeading ?? '')
        .trim()
        .slice(0, 100),
      factsSubheading: String(hp.factsSubheading ?? base.homePage.factsSubheading ?? '')
        .trim()
        .slice(0, 240),
      facts: Array.isArray(hp.facts)
        ? hp.facts.slice(0, 8).map((fc, idx) => ({
            id: String(fc?.id || `fc-${idx + 1}`).slice(0, 48),
            value: String(fc?.value || '').trim().slice(0, 24),
            label: String(fc?.label || '').trim().slice(0, 60),
            detail: fc?.detail ? String(fc.detail).trim().slice(0, 140) : undefined,
          })).filter((fc) => fc.label)
        : base.homePage.facts,
      updatedAt: new Date().toISOString(),
    },
    loginPage: {
      eyebrow: String(lp.eyebrow ?? base.loginPage.eyebrow).trim().slice(0, 60),
      title: String(lp.title || base.loginPage.title).trim().slice(0, 100),
      subtitle: String(lp.subtitle || base.loginPage.subtitle).trim().slice(0, 240),
      showcaseHeadline: String(lp.showcaseHeadline || base.loginPage.showcaseHeadline)
        .trim()
        .slice(0, 160),
      showcaseBody: String(lp.showcaseBody || base.loginPage.showcaseBody).trim().slice(0, 400),
      showcaseImageUrl: isSafeImageSrc(String(lp.showcaseImageUrl || ''))
        ? String(lp.showcaseImageUrl)
        : base.loginPage.showcaseImageUrl,
      googleButtonLabel: String(lp.googleButtonLabel || base.loginPage.googleButtonLabel)
        .trim()
        .slice(0, 60),
      showStaffLogin:
        typeof lp.showStaffLogin === 'boolean' ? lp.showStaffLogin : base.loginPage.showStaffLogin,
      showDemoPreview:
        typeof lp.showDemoPreview === 'boolean'
          ? lp.showDemoPreview
          : base.loginPage.showDemoPreview,
      noticeBanner: String(lp.noticeBanner ?? base.loginPage.noticeBanner).trim().slice(0, 240),
      footerSupportText: String(lp.footerSupportText ?? base.loginPage.footerSupportText)
        .trim()
        .slice(0, 200),
    },
    whatsapp: {
      enabled: typeof wa.enabled === 'boolean' ? wa.enabled : base.whatsapp.enabled,
      phoneNumber: String(wa.phoneNumber || base.whatsapp.phoneNumber).trim().slice(0, 32),
      displayName: String(wa.displayName || base.whatsapp.displayName).trim().slice(0, 64),
      welcomeMessage: String(wa.welcomeMessage || base.whatsapp.welcomeMessage).trim().slice(0, 240),
      prefillTemplate: String(wa.prefillTemplate ?? base.whatsapp.prefillTemplate)
        .trim()
        .slice(0, 240),
      buttonLabel: String(wa.buttonLabel || base.whatsapp.buttonLabel).trim().slice(0, 40),
      allowedRoles: sanitizeAllowedRoles(wa.allowedRoles),
      showOnLoginPage:
        typeof wa.showOnLoginPage === 'boolean'
          ? wa.showOnLoginPage
          : base.whatsapp.showOnLoginPage,
    },
    customPages: sanitizeCustomPages(incoming.customPages, base.customPages),
    customForms: sanitizeCustomForms(incoming.customForms, base.customForms),
    addons: Array.isArray(incoming.addons)
      ? (() => {
          const baseMap = new Map(base.addons.map((a) => [a.id, a]));
          const sanitizedIncoming = incoming.addons.slice(0, 40).map((a) => {
            const def = baseMap.get(String(a?.id || ''));
            const mPrice = Number(a?.priceMonthlyZar);
            const yPrice = Number(a?.priceAnnualZar);
            return {
              id: String(a?.id || `addon-${Date.now()}`).slice(0, 64),
              name: String(a?.name || '').trim().slice(0, 80),
              description: String(a?.description || '').trim().slice(0, 240),
              category: ['AI', 'Security', 'Media', 'Learning', 'Operations', 'Custom'].includes(
                a?.category
              )
                ? a.category
                : 'Custom',
              enabled: Boolean(a?.enabled),
              builtin: Boolean(a?.builtin),
              superAdminOnly: Boolean(a?.superAdminOnly),
              priceMonthlyZar:
                Number.isFinite(mPrice) && mPrice >= 0 && mPrice <= 500_000
                  ? Math.round(mPrice)
                  : def?.priceMonthlyZar ?? 0,
              priceAnnualZar:
                Number.isFinite(yPrice) && yPrice >= 0 && yPrice <= 5_000_000
                  ? Math.round(yPrice)
                  : def?.priceAnnualZar ?? 0,
              configSummary: a?.configSummary ? String(a.configSummary).trim().slice(0, 100) : undefined,
            };
          });
          const existingIds = new Set(sanitizedIncoming.map((a) => a.id));
          const missingDefaults = base.addons.filter((a) => !existingIds.has(a.id));
          return [...sanitizedIncoming, ...missingDefaults];
        })()
      : base.addons,
    updatedAt: new Date().toISOString(),
  };
}

export function loadServerSiteConfig(): PlatformSettings {
  try {
    if (fs.existsSync(SITE_CONFIG_PATH)) {
      const raw = JSON.parse(fs.readFileSync(SITE_CONFIG_PATH, 'utf8')) as Partial<PlatformSettings>;
      return sanitizePlatformSettings(raw);
    }
  } catch {
    // Fallback cleanly to default config
  }
  return createDefaultSiteConfig();
}

export function saveServerSiteConfig(incoming: Partial<PlatformSettings>): PlatformSettings {
  const sanitized = sanitizePlatformSettings(incoming);
  fs.writeFileSync(SITE_CONFIG_PATH, JSON.stringify(sanitized, null, 2), 'utf8');
  return sanitized;
}
