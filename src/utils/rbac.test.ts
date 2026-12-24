import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessSection,
  canAddOrManageLearners,
  canAllocateCoursesOrModules,
  canAllocateLearners,
  canBroadcastNotifications,
  canCreateRole,
  canManageUsers,
  canUserAccessSection,
  formatZar,
  getEffectiveSections,
  hasPermission,
  isAddonAccessibleForSchool,
  isAddonEnabled,
  isAdminRole,
  isCourseAssignedToTeacher,
  isLearnerLinkedToActor,
  isSafeActionTarget,
  isSectionEnabledByAddons,
  isSuperAdmin,
  resolveScopedBranchId,
} from './rbac';
import { createDefaultSiteConfig } from '../data/defaultSiteConfig';
import { resolveHubAdminSourceUrl, resolveHubFallbackUrl } from '../data/hubFallbackUrls';
import { applyAllCustomRoleRecommendations } from './customRoles';
import type { AddonConfig, SchoolOrganization, UserRecord } from '../types/steamhub';

test('super_admin has wildcard permission and can create any role', () => {
  assert.equal(hasPermission('super_admin', 'users:create'), true);
  assert.equal(hasPermission('super_admin', 'analytics:read'), true);
  assert.equal(canCreateRole('super_admin', 'admin'), true);
  assert.equal(canCreateRole('super_admin', 'super_admin'), true);
  assert.equal(isAdminRole('super_admin'), true);
  assert.equal(canAccessSection('super_admin', 'settings'), true);
  assert.equal(canAccessSection('super_admin', 'home'), true);
  assert.equal(canAccessSection('super_admin', 'pages'), true);
  assert.equal(canAccessSection('super_admin', 'forms'), true);
});

test('admin cannot create another admin or super_admin', () => {
  assert.equal(canManageUsers('admin'), true);
  assert.equal(canCreateRole('admin', 'teacher'), true);
  assert.equal(canCreateRole('admin', 'learner'), true);
  assert.equal(canCreateRole('admin', 'admin'), false);
  assert.equal(canCreateRole('admin', 'super_admin'), false);
});

test('learner and parent cannot access admin analytics, settings, or user management', () => {
  assert.equal(canAccessSection('learner', 'analytics'), false);
  assert.equal(canAccessSection('learner', 'users'), false);
  assert.equal(canAccessSection('learner', 'settings'), false);
  assert.equal(canAccessSection('parent', 'analytics'), false);
  assert.equal(canAccessSection('parent', 'billing'), true);
  assert.equal(canAccessSection('billing_officer', 'billing'), true);
  assert.equal(canAccessSection('billing_officer', 'hub'), false);
});

test('per-user accessPolicy and addon toggles restrict available navigation sections', () => {
  const addons: AddonConfig[] = [
    {
      id: 'addon-leaderboard',
      name: 'Leaderboard',
      description: 'Points',
      category: 'Learning',
      enabled: false,
      builtin: true,
    },
    {
      id: 'addon-innovator-hub',
      name: 'Hub',
      description: 'Tools',
      category: 'Learning',
      enabled: true,
      builtin: true,
    },
  ];
  const learner: UserRecord = {
    id: 'u-test',
    username: 'test.learner',
    displayName: 'Test Learner',
    email: 'test@steam4kids.example',
    role: 'learner',
    status: 'active',
    region: 'Gauteng North',
    avatarEmoji: '🚀',
    points: 0,
    streakDays: 1,
    courseIds: ['Coding Foundations'],
    appIds: ['makecode'],
    linkedLearnerIds: [],
    accessPolicy: {
      allowedSections: ['home', 'content', 'leaderboard', 'profile'],
      canViewVideos: true,
      canUseAssistant: false,
      canSaveOffline: false,
      canEditProfile: false,
    },
    lastActiveAt: '2026-12-23T00:00:00Z',
    createdAt: '2026-12-23T00:00:00Z',
  };

  assert.equal(isAddonEnabled(addons, 'addon-leaderboard'), false);
  const sections = getEffectiveSections('learner', learner, addons);
  assert.deepEqual(sections, ['home', 'content', 'profile']);
  assert.equal(canUserAccessSection('learner', 'hub', learner, addons), false);
  assert.equal(canUserAccessSection('learner', 'content', learner, addons), true);
});

test('broadcast notifications restricted to admin, regional manager, and teacher', () => {
  assert.equal(canBroadcastNotifications('super_admin'), true);
  assert.equal(canBroadcastNotifications('admin'), true);
  assert.equal(canBroadcastNotifications('regional_manager'), true);
  assert.equal(canBroadcastNotifications('teacher'), true);
  assert.equal(canBroadcastNotifications('learner'), false);
  assert.equal(canBroadcastNotifications('parent'), false);
});

test('formatZar formats South African Rand cleanly and isSafeActionTarget blocks unsafe schemes', () => {
  assert.match(formatZar(1250), /^R1[\s,]250$/);
  assert.equal(formatZar(450), 'R450');
  assert.equal(isSafeActionTarget('#section:hub'), true);
  assert.equal(isSafeActionTarget('https://steam4kids.example/guide'), true);
  assert.equal(isSafeActionTarget('javascript:alert(1)'), false);
  assert.equal(isSafeActionTarget('data:text/html,<script>'), false);
});

test('Super Admin role check, Multi Branch scoping, and Smart School feature switches work properly', () => {
  assert.equal(isSuperAdmin('super_admin'), true);
  assert.equal(isSuperAdmin('admin'), false);
  assert.equal(isSuperAdmin('teacher'), false);

  const staffUser: UserRecord = {
    id: 'u-staff-lp',
    username: 'staff.lp',
    displayName: 'Staff Limpopo',
    email: 'staff@steam4kids.example',
    role: 'admin',
    status: 'active',
    region: 'Limpopo',
    branchId: 'br-lp',
    avatarEmoji: '🧭',
    points: 0,
    streakDays: 1,
    courseIds: [],
    appIds: [],
    linkedLearnerIds: [],
    lastActiveAt: '2026-12-23T00:00:00Z',
    createdAt: '2026-12-23T00:00:00Z',
  };

  assert.equal(resolveScopedBranchId('super_admin', staffUser, 'all', true), 'all');
  assert.equal(resolveScopedBranchId('super_admin', staffUser, 'br-wc', true), 'br-wc');
  assert.equal(resolveScopedBranchId('admin', staffUser, 'all', true), 'br-lp');
  assert.equal(resolveScopedBranchId('admin', staffUser, 'br-wc', false), 'all');

  const baseAddons = createDefaultSiteConfig().addons;
  const smartAddons = baseAddons.filter((a) => a.superAdminOnly);
  assert.equal(smartAddons.length, 22);

  // Zoom OR Gmeet enables live_classes; disabling both removes live_classes
  const zoomOffOnly = baseAddons.map((a) =>
    a.id === 'addon-zoom-live' ? { ...a, enabled: false } : a
  );
  assert.equal(isSectionEnabledByAddons(zoomOffOnly, 'live_classes'), true);

  const bothLiveOff = zoomOffOnly.map((a) =>
    a.id === 'addon-gmeet-live' ? { ...a, enabled: false } : a
  );
  assert.equal(isSectionEnabledByAddons(bothLiveOff, 'live_classes'), false);

  const coursesOff = baseAddons.map((a) =>
    a.id === 'addon-online-courses' ? { ...a, enabled: false } : a
  );
  assert.equal(canUserAccessSection('super_admin', 'courses', null, coursesOff), false);
});

test('multi-school paid addon gating restricts unpaid school sections unless pricing is disabled or actor is super_admin', () => {
  const cfg = createDefaultSiteConfig();
  const tenantSchool: SchoolOrganization = {
    id: 'sch-pilot',
    name: 'Pilot School',
    code: 'PLT-01',
    schoolType: 'High School',
    ownerUserId: 'u-pilot-admin',
    ownerName: 'Nomsa Dube',
    ownerEmail: 'nomsa@pilot.org',
    region: 'Western Cape',
    city: 'Cape Town',
    phone: '+27 21 555 0101',
    billingCycle: 'monthly',
    paidAddonIds: ['addon-online-courses'],
    extraBranchesPurchased: 0,
    branchIds: ['br-pilot-1'],
    websiteMode: 'built_in_homepage',
    subscriptionStatus: 'active',
    lastPaymentAmountZar: 1698,
    createdAt: '2026-12-23T00:00:00Z',
  };

  assert.equal(
    isAddonAccessibleForSchool(cfg.addons, 'addon-online-courses', tenantSchool, true),
    true
  );
  assert.equal(
    isAddonAccessibleForSchool(cfg.addons, 'addon-qr-attendance', tenantSchool, true),
    false
  );
  assert.equal(canUserAccessSection('admin', 'courses', null, cfg.addons, tenantSchool, true), true);
  assert.equal(
    canUserAccessSection('admin', 'attendance', null, cfg.addons, tenantSchool, true),
    false
  );
  // Disabling optional pricing unlocks globally enabled features for all schools
  assert.equal(
    canUserAccessSection('admin', 'attendance', null, cfg.addons, tenantSchool, false),
    true
  );
  // Super Admin retains global inspection access regardless of individual tenant selection
  assert.equal(
    canUserAccessSection('super_admin', 'attendance', null, cfg.addons, tenantSchool, true),
    true
  );
});

test('custom roles apply all recommendations and scope navigation without escalating non-admin tiers', () => {
  const built = applyAllCustomRoleRecommendations({
    id: 'role-bus-lead',
    name: 'Bus & Transport Lead',
    description: 'Manages Loctransie GPS routes',
    baseRole: 'teacher',
    allowedSections: ['transport_tracker', 'settings', 'audit'],
    permissions: ['*', 'notifications:send'],
    canViewVideos: false,
    canUseAssistant: true,
    canSaveOffline: true,
    canEditProfile: true,
  });

  // Escalation guard strips settings/audit and wildcard *
  assert.equal(built.allowedSections.includes('settings'), false);
  assert.equal(built.allowedSections.includes('audit'), false);
  assert.equal(built.permissions.includes('*'), false);

  // Core workspace anchors & smart companion pairing (transport_tracker -> messages + notifications)
  assert.equal(built.allowedSections.includes('home'), true);
  assert.equal(built.allowedSections.includes('overview'), true);
  assert.equal(built.allowedSections.includes('profile'), true);
  assert.equal(built.allowedSections.includes('messages'), true);
  assert.equal(built.allowedSections.includes('notifications'), true);
  assert.equal(built.requireTwoFactor, true);
  assert.equal(built.auditTagged, true);
  assert.equal(built.recommendationsApplied.length, 6);

  const cfg = createDefaultSiteConfig();
  const customUser: UserRecord = {
    id: 'u-bus-1',
    username: 'driver.sipho',
    displayName: 'Sipho Driver',
    email: 'driver@steam4kids.example',
    role: 'teacher',
    customRoleId: built.id,
    status: 'active',
    region: 'Gauteng North',
    avatarEmoji: '🚌',
    points: 0,
    streakDays: 1,
    courseIds: [],
    appIds: [],
    linkedLearnerIds: [],
    lastActiveAt: '2026-12-23T00:00:00Z',
    createdAt: '2026-12-23T00:00:00Z',
  };

  const sections = getEffectiveSections('teacher', customUser, cfg.addons, null, false, [built]);
  assert.equal(sections.includes('transport_tracker'), true);
  assert.equal(sections.includes('messages'), true);
  assert.equal(sections.includes('settings'), false);
});

test('teachers only access linked learners and assigned courses, and cannot allocate learners, courses, or modules', () => {
  const teacher: UserRecord = {
    id: 'u-teacher-test',
    username: 'teacher.sipho',
    displayName: 'Sipho Dlamini',
    email: 'sipho@steam4kids.example',
    role: 'teacher',
    status: 'active',
    region: 'Gauteng North',
    avatarEmoji: '👨🏽‍🏫',
    points: 0,
    streakDays: 5,
    courseIds: ['Coding Foundations', 'Robotics 1'],
    appIds: ['makecode', 'tinkercad'],
    linkedLearnerIds: ['u-learner-1', 'u-learner-2'],
    lastActiveAt: '2026-12-23T00:00:00Z',
    createdAt: '2026-12-23T00:00:00Z',
  };

  // Linked learner scoping
  assert.equal(isLearnerLinkedToActor('teacher', teacher, 'u-learner-1'), true);
  assert.equal(isLearnerLinkedToActor('teacher', teacher, 'u-learner-2'), true);
  assert.equal(isLearnerLinkedToActor('teacher', teacher, 'u-learner-3'), false);
  assert.equal(isLearnerLinkedToActor('admin', teacher, 'u-learner-3'), true);

  // Assigned course scoping
  assert.equal(isCourseAssignedToTeacher('teacher', teacher, 'Robotics 1'), true);
  assert.equal(isCourseAssignedToTeacher('teacher', teacher, 'Coding Foundations'), true);
  assert.equal(isCourseAssignedToTeacher('teacher', teacher, 'Web Design'), false);

  // Teacher blocked from adding/allocating learners, courses, or modules
  assert.equal(canAddOrManageLearners('teacher'), false);
  assert.equal(canAllocateLearners('teacher'), false);
  assert.equal(canAllocateCoursesOrModules('teacher'), false);
  assert.equal(canCreateRole('teacher', 'learner'), false);
  assert.equal(canAccessSection('teacher', 'users'), false);
  assert.equal(canAccessSection('teacher', 'settings'), false);

  // Admin & Super Admin retain allocation permissions
  assert.equal(canAddOrManageLearners('admin'), true);
  assert.equal(canAllocateLearners('admin'), true);
  assert.equal(canAllocateCoursesOrModules('admin'), true);
  assert.equal(canAllocateLearners('super_admin'), true);
  assert.equal(canAllocateCoursesOrModules('super_admin'), true);
});

test('static Netlify hub fallback URLs resolve safely for built-in and custom apps including tinkercad joinclass link', () => {
  assert.equal(
    resolveHubFallbackUrl({ id: 'tinkercad', framePolicy: 'direct' }),
    'https://www.tinkercad.com/joinclass/BUHAXP8AA'
  );
  assert.equal(
    resolveHubFallbackUrl({ id: 'makecode', framePolicy: 'direct' }),
    'https://makecode.microbit.org/'
  );
  assert.equal(
    resolveHubFallbackUrl({
      id: 'app-custom-1',
      url: 'https://www.geogebra.org/classic',
      framePolicy: 'direct',
    }),
    'https://www.geogebra.org/classic'
  );
  assert.equal(
    resolveHubFallbackUrl({
      id: 'app-bad',
      url: 'javascript:alert(1)',
      framePolicy: 'direct',
    }),
    undefined
  );
  assert.equal(
    resolveHubAdminSourceUrl({ id: 'scratch' }),
    'https://scratch.mit.edu/'
  );
});


