import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizePlatformSettings } from './siteStore.ts';
import { createDefaultSiteConfig } from '../src/data/defaultSiteConfig.ts';

test('sanitizePlatformSettings clamps infrastructure quotas, rejects unsafe nav links, and preserves built-in infrastructure services', () => {
  const base = createDefaultSiteConfig();
  const sanitized = sanitizePlatformSettings({
    ...base,
    infrastructure: {
      environmentLabel: 'staging-za',
      defaultTimezone: 'Africa/Johannesburg',
      defaultLocale: 'en-ZA',
      currencyCode: 'ZAR',
      maxUploadSizeMb: 5000,
      apiRateLimitPerMinute: 1,
      mediaCacheTtlSeconds: 10,
      auditLogRetentionDays: 99999,
      backupFrequency: 'weekly',
      featureFlags: {
        enablePublicPortal: true,
        enableApiAccess: true,
        enableCustomModules: true,
        enableAuditExport: false,
        enableWebhookRetries: true,
        readOnlyMaintenanceMode: true,
      },
      customNavLinks: [
        { id: 'n1', label: 'Bad JS', target: 'javascript:alert(1)', allowedRoles: 'all' },
        { id: 'n2', label: 'Modules', target: '#section:custom_module', allowedRoles: 'all' },
      ],
      customSettings: [
        {
          id: 's1',
          key: 'allow extra!',
          label: 'Allow Extra',
          value: 'yes',
          category: 'Feature',
        },
      ],
      infrastructureModules: [
        {
          id: 'infra-custom-edge',
          name: 'Durban Edge Relay',
          description: 'Local school cache node',
          kind: 'cdn_cache',
          enabled: true,
          builtin: false,
          regionScope: 'KZN',
        },
      ],
    },
  });

  assert.ok(sanitized.infrastructure);
  assert.equal(sanitized.infrastructure!.maxUploadSizeMb, 250);
  assert.equal(sanitized.infrastructure!.apiRateLimitPerMinute, 30);
  assert.equal(sanitized.infrastructure!.mediaCacheTtlSeconds, 60);
  assert.equal(sanitized.infrastructure!.auditLogRetentionDays, 3650);
  assert.equal(sanitized.infrastructure!.featureFlags.readOnlyMaintenanceMode, true);
  assert.equal(sanitized.infrastructure!.customNavLinks.length, 1);
  assert.equal(sanitized.infrastructure!.customNavLinks[0].target, '#section:custom_module');
  assert.equal(sanitized.infrastructure!.customSettings[0].key, 'ALLOW_EXTRA_');
  // Must preserve built-in infrastructure modules alongside the newly added custom module
  assert.ok(
    sanitized.infrastructure!.infrastructureModules.some((m) => m.id === 'infra-custom-edge')
  );
  assert.ok(
    sanitized.infrastructure!.infrastructureModules.some((m) => m.id === 'infra-cdn-cache')
  );
});

test('sanitizePlatformSettings sanitizes customModules and rejects javascript quickActions', () => {
  const base = createDefaultSiteConfig();
  const sanitized = sanitizePlatformSettings({
    ...base,
    customModules: [
      {
        id: 'mod-science-1',
        slug: 'Science Fair!',
        name: 'Science Fair Tracker',
        navLabel: 'Science Fair',
        description: 'Tracks team booth readiness',
        category: 'Learning',
        moduleType: 'tracker',
        enabled: true,
        showInSidebar: true,
        allowedRoles: ['teacher', 'learner'],
        kpis: [{ label: 'Teams', value: '12' }],
        checklistItems: [{ id: 'c1', label: 'Safety sign-off', completed: false }],
        fields: [{ id: 'team', label: 'Team Name', type: 'text', required: true }],
        seedEntries: [
          {
            id: 'e1',
            createdAt: '2026-01-01T00:00:00.000Z',
            status: 'Active',
            values: { 'Team Name': 'Solar Racers' },
          },
        ],
        quickActions: [
          { label: 'Exploit', target: 'javascript:alert(1)' },
          { label: 'Hub', target: '#section:hub' },
        ],
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  });

  assert.ok(sanitized.customModules);
  assert.equal(sanitized.customModules!.length, 1);
  assert.equal(sanitized.customModules![0].slug, 'science-fair');
  assert.deepEqual(sanitized.customModules![0].allowedRoles, ['teacher', 'learner']);
  assert.equal(sanitized.customModules![0].quickActions?.length, 1);
  assert.equal(sanitized.customModules![0].quickActions?.[0].target, '#section:hub');
});
