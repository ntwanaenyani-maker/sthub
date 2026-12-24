import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAiBuilderProviderStatuses,
  parseAndSanitizeAiEditPlan,
} from './aiSiteBuilder.ts';

test('parseAndSanitizeAiEditPlan strips unsafe links and preserves structured site edits', () => {
  const sample = JSON.stringify({
    summary: 'Created Parent Guide and updated login notice.',
    homePagePatch: {
      theme: 'midnight',
      headline: 'Welcome to 2027 STEAM Labs',
    },
    loginPagePatch: {
      showDemoPreview: false,
      noticeBanner: 'Term 1 classes open Monday.',
    },
    newCustomPage: {
      title: 'Parent Handbook',
      subtitle: 'Quick reference',
      navLabel: 'Handbook',
      slug: 'parent handbook!',
      blocks: [
        {
          kind: 'links',
          title: 'Shortcuts',
          body: 'Tap below',
          items: [
            { label: 'Unsafe JS', value: 'javascript:alert(1)' },
            { label: 'Library', value: '#section:content' },
          ],
        },
      ],
    },
    newCustomForm: {
      title: 'Orientation RSVP',
      description: 'Confirm attendance',
      submitLabel: 'Confirm',
      successMessage: 'Confirmed',
      fields: [{ label: 'Learner Name', type: 'text', required: true }],
    },
    newAddon: {
      name: 'Quiz Timer Pro',
      category: 'Learning',
      description: 'Adds countdown clocks to quizzes',
    },
  });

  const plan = parseAndSanitizeAiEditPlan(sample, 'gemini', 'gemini-helium');
  assert.ok(plan);
  assert.equal(plan.homePagePatch?.theme, 'midnight');
  assert.equal(plan.loginPagePatch?.showDemoPreview, false);
  assert.equal(plan.newCustomPage?.slug, 'parent-handbook');
  const links = plan.newCustomPage?.blocks[0]?.items || [];
  assert.equal(links[0].value, '#section:overview');
  assert.equal(links[1].value, '#section:content');
  assert.equal(plan.newCustomForm?.fields[0].label, 'Learner Name');
  assert.equal(plan.newAddon?.name, 'Quiz Timer Pro');
});

test('getAiBuilderProviderStatuses exposes Gemini, OpenCode, and Kilo status safely', () => {
  const statuses = getAiBuilderProviderStatuses();
  assert.equal(statuses.length, 3);
  assert.deepEqual(
    statuses.map((s) => s.id),
    ['gemini', 'opencode', 'kilo']
  );
  assert.equal(statuses[0].model, 'gemini-helium');
});

test('parseAndSanitizeAiEditPlan clamps infrastructure quotas, filters unsafe nav links, and sanitizes modules & roles', () => {
  const sample = JSON.stringify({
    summary: 'Provisioned Safety Ledger module, Edge Mirror, and Lab Prefect role.',
    generalPatch: {
      brandName: 'SteamHub Academy',
      accentColor: 'teal',
      maintenanceBannerEnabled: true,
      maintenanceBannerText: 'Lab audit Friday.',
      addCourses: ['Quantum Computing Club', 'Robotics Engineering'],
    },
    infrastructurePatch: {
      environmentLabel: 'production-za',
      maxUploadSizeMb: 9999,
      apiRateLimitPerMinute: 5,
      featureFlags: { enableCustomModules: true, enableAuditExport: true },
      addCustomSettings: [
        { key: 'kiosk mode!', label: 'Kiosk Lock', value: 'true', category: 'Feature' },
      ],
      addNavLinks: [
        { label: 'Bad Script', target: 'javascript:alert(1)' },
        { label: 'Forms', target: '#section:forms' },
      ],
      addInfrastructureModules: [
        {
          name: 'Cape Town Media Mirror',
          description: 'Regional edge cache for offline video streams',
          kind: 'cdn_cache',
          regionScope: 'Western Cape',
        },
      ],
    },
    newCustomModule: {
      name: 'Lab Chemical Safety Ledger',
      slug: 'Lab Safety!',
      navLabel: 'Lab Safety',
      description: 'Tracks chemistry kit inspections',
      category: 'Operations',
      moduleType: 'tracker',
      kpis: [{ label: 'Inspected', value: '18', hint: 'This month' }],
      checklistItems: [{ label: 'Verify eyewash station', owner: 'Safety Officer' }],
      fields: [
        { id: 'item', label: 'Kit Name', type: 'text', required: true },
        { id: 'rating', label: 'Condition', type: 'select', options: ['Good', 'Service'] },
      ],
      seedEntries: [
        {
          status: 'Active',
          valuesJson: JSON.stringify({ 'Kit Name': 'Acid Base Locker A', Condition: 'Good' }),
        },
      ],
      quickActions: [
        { label: 'Unsafe', target: 'data:text/html,<script>' },
        { label: 'Open Content', target: '#section:content' },
      ],
    },
    newCustomRole: {
      name: 'Makerspace Steward',
      description: 'Assists in lab equipment tracking',
      baseRole: 'teacher',
      allowedSections: ['home', 'custom_module', 'content', 'settings', 'audit'],
      permissions: ['*', 'courses:read'],
    },
  });

  const plan = parseAndSanitizeAiEditPlan(sample, 'gemini', 'gemini-helium');
  assert.ok(plan);
  assert.equal(plan.generalPatch?.accentColor, 'teal');
  assert.deepEqual(plan.generalPatch?.addCourses, ['Quantum Computing Club', 'Robotics Engineering']);

  assert.equal(plan.infrastructurePatch?.maxUploadSizeMb, 250);
  assert.equal(plan.infrastructurePatch?.apiRateLimitPerMinute, 30);
  assert.equal(plan.infrastructurePatch?.addCustomSettings?.[0].key, 'KIOSK_MODE_');
  assert.equal(plan.infrastructurePatch?.addNavLinks?.[0].target, '#section:overview');
  assert.equal(plan.infrastructurePatch?.addNavLinks?.[1].target, '#section:forms');
  assert.equal(plan.infrastructurePatch?.addInfrastructureModules?.[0].kind, 'cdn_cache');

  assert.equal(plan.newCustomModule?.slug, 'lab-safety');
  assert.equal(plan.newCustomModule?.seedEntries?.[0].values['Kit Name'], 'Acid Base Locker A');
  assert.equal(plan.newCustomModule?.quickActions?.[0].target, '#section:overview');
  assert.equal(plan.newCustomModule?.quickActions?.[1].target, '#section:content');

  assert.ok(plan.newCustomRole);
  assert.ok(!plan.newCustomRole!.allowedSections.includes('settings'));
  assert.ok(!plan.newCustomRole!.allowedSections.includes('audit'));
  assert.ok(plan.newCustomRole!.allowedSections.includes('custom_module'));
  assert.deepEqual(plan.newCustomRole!.permissions, ['courses:read']);
});

