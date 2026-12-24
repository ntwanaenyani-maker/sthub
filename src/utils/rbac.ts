import type { AddonConfig, BranchRecord, CustomRoleDefinition, NavSection, PlatformSettings, PricingTierConfig, RoleKey, SchoolOrganization, UserRecord } from '../types/steamhub';

export const ROLE_LABELS: Record<RoleKey, string> = {
  super_admin: 'Super Administrator',
  admin: 'Administrator',
  regional_manager: 'Regional Manager',
  teacher: 'Teacher',
  learner: 'Learner',
  parent: 'Parent',
  billing_officer: 'Billing Officer',
  driver: 'Bus Driver',
};

export const ROLE_SHORT_LABELS: Record<RoleKey, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  regional_manager: 'Regional Mgr',
  teacher: 'Teacher',
  learner: 'Learner',
  parent: 'Parent',
  billing_officer: 'Billing',
  driver: 'Driver',
};

export const ROLE_PERMISSIONS: Record<RoleKey, string[]> = {
  super_admin: ['*'],
  admin: [
    'analytics:read',
    'users:read',
    'users:create',
    'users:update',
    'users:disable',
    'courses:read',
    'courses:write',
    'reports:read',
    'notifications:send',
    'audit:read',
    'sessions:manage',
    'meetings:manage',
    'billing:read',
    'settings:read',
    'settings:write',
  ],
  regional_manager: [
    'learners:read:region',
    'teachers:read:region',
    'courses:read',
    'progress:read:region',
    'reports:read:region',
    'notifications:send',
    'meetings:manage',
  ],
  teacher: [
    'learners:read:assigned',
    'courses:read:assigned',
    'lessons:write:assigned',
    'assessments:write:assigned',
    'messages:assigned',
    'notifications:send',
    'meetings:manage',
  ],
  learner: [
    'profile:read:self',
    'courses:read:enrolled',
    'assessments:read:self',
    'homework:read:self',
    'hub:launch',
  ],
  parent: [
    'children:read:linked',
    'progress:read:linked',
    'messages:linked',
    'billing:read:linked',
    'meetings:request',
  ],
  billing_officer: [
    'billing:read',
    'billing:write',
    'reports:read:finance',
  ],
  driver: [
    'transport:read',
    'transport:write',
    'transport:billing',
    'transport:fares',
    'transport:alerts',
    'billing:read',
    'billing:write',
    'messages:assigned',
    'notifications:send',
    'profile:read:self',
  ],
};

export const ROLE_NAVIGATION: Record<RoleKey, NavSection[]> = {
  super_admin: [
    'home',
    'overview',
    'school_portal',
    'branches',
    'analytics',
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
    'notifications',
    'settings',
    'audit',
    'profile',
  ],
  admin: [
    'home',
    'overview',
    'school_portal',
    'branches',
    'analytics',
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
    'notifications',
    'settings',
    'audit',
    'profile',
  ],
  regional_manager: [
    'home',
    'overview',
    'hub',
    'content',
    'courses',
    'live_classes',
    'attendance',
    'cbse_exams',
    'behaviour',
    'pages',
    'forms',
    'custom_module',
    'groups',
    'users',
    'meetings',
    'messages',
    'leaderboard',
    'notifications',
    'profile',
  ],
  teacher: [
    'home',
    'overview',
    'hub',
    'content',
    'courses',
    'live_classes',
    'attendance',
    'cbse_exams',
    'behaviour',
    'tutor_marketplace',
    'pages',
    'forms',
    'custom_module',
    'groups',
    'meetings',
    'messages',
    'leaderboard',
    'notifications',
    'profile',
  ],
  learner: [
    'home',
    'overview',
    'mobile_app',
    'hub',
    'content',
    'courses',
    'live_classes',
    'attendance',
    'cbse_exams',
    'behaviour',
    'transport_tracker',
    'tutor_marketplace',
    'pages',
    'forms',
    'custom_module',
    'groups',
    'leaderboard',
    'messages',
    'notifications',
    'profile',
  ],
  parent: [
    'home',
    'overview',
    'mobile_app',
    'content',
    'courses',
    'cbse_exams',
    'behaviour',
    'transport_tracker',
    'tutor_marketplace',
    'pages',
    'forms',
    'custom_module',
    'meetings',
    'messages',
    'billing',
    'notifications',
    'profile',
  ],
  billing_officer: [
    'home',
    'overview',
    'pages',
    'custom_module',
    'billing',
    'messages',
    'notifications',
    'profile',
  ],
  driver: [
    'home',
    'overview',
    'transport_tracker',
    'billing',
    'messages',
    'notifications',
    'profile',
  ],
};

const SECTION_ADDON_MAP: Partial<Record<NavSection, string>> = {
  branches: 'addon-multi-branch',
  mobile_app: 'addon-mobile-portal',
  courses: 'addon-online-courses',
  attendance: 'addon-qr-attendance',
  cbse_exams: 'addon-cbse-exam',
  behaviour: 'addon-behaviour-records',
  whatsapp_alerts: 'addon-whatsapp-sms',
  ai_lessons: 'addon-ai-lesson-planner',
  finance_accounting: 'addon-advanced-finance',
  student_portfolio: 'addon-student-portfolio',
  report_cards: 'addon-report-cards',
  staff_payroll: 'addon-staff-payroll',
  parent_booking: 'addon-parent-booking',
  transport_tracker: 'addon-loctransie-transport',
  canteen_wallet: 'addon-canteen-wallet',
  smart_timetable: 'addon-smart-timetable',
  digital_library: 'addon-digital-library',
  alumni_mentorship: 'addon-alumni-mentorship',
  tutor_marketplace: 'addon-tutor-marketplace',
  hub: 'addon-innovator-hub',
  pages: 'addon-custom-pages',
  forms: 'addon-custom-forms',
  leaderboard: 'addon-leaderboard',
  billing: 'addon-billing',
};

export const ALL_ASSIGNABLE_SECTIONS: NavSection[] = [
  'home',
  'overview',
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
  'hub',
  'content',
  'courses',
  'live_classes',
  'attendance',
  'cbse_exams',
  'behaviour',
  'pages',
  'forms',
  'custom_module',
  'groups',
  'leaderboard',
  'meetings',
  'messages',
  'billing',
  'notifications',
  'profile',
];

export function hasPermission(role: RoleKey, permission: string): boolean {
  const granted = ROLE_PERMISSIONS[role] || [];
  return granted.includes('*') || granted.includes(permission);
}

export function canAccessSection(role: RoleKey, section: NavSection): boolean {
  return (ROLE_NAVIGATION[role] || []).includes(section);
}

export function isAddonEnabled(addons: AddonConfig[] | undefined, addonId: string): boolean {
  if (!addons || addons.length === 0) return true;
  const found = addons.find((a) => a.id === addonId);
  return found ? found.enabled : true;
}

export function isAddonAccessibleForSchool(
  addons: AddonConfig[] | undefined,
  addonId: string,
  school?: SchoolOrganization | null,
  pricingEnabled?: boolean
): boolean {
  if (!isAddonEnabled(addons, addonId)) return false;
  if (!pricingEnabled || !school) return true;
  if (school.paidAddonIds.includes(addonId)) return true;
  const addon = addons?.find((a) => a.id === addonId);
  if (!addon) return true;
  const price =
    school.billingCycle === 'annual'
      ? Number(addon.priceAnnualZar ?? 0)
      : Number(addon.priceMonthlyZar ?? 0);
  return price <= 0;
}

export function getSchoolActiveTier(
  siteConfig?: Pick<PlatformSettings, 'pricing'> | null,
  school?: SchoolOrganization | null
): PricingTierConfig | null {
  const tiers = siteConfig?.pricing?.tiers || [];
  if (tiers.length === 0) return null;
  if (school?.pricingTierId) {
    const exact = tiers.find((t) => t.id === school.pricingTierId);
    if (exact) return exact;
  }
  if (school && (school.paidAddonIds.includes('addon-multi-branch') || school.extraBranchesPurchased > 0)) {
    const growth = tiers.find((t) => t.allowMultiBranchAdmin);
    if (growth) return growth;
  }
  return tiers[0] || null;
}

export function canAdminManageMultiBranch(
  effectiveRole: RoleKey,
  siteConfig?: Pick<PlatformSettings, 'addons' | 'pricing'> | null,
  school?: SchoolOrganization | null
): boolean {
  if (effectiveRole === 'super_admin') return true;
  if (effectiveRole !== 'admin') return false;
  const addons = siteConfig?.addons;
  if (!isAddonEnabled(addons, 'addon-multi-branch')) return false;
  const pricing = siteConfig?.pricing;
  const accessMode = pricing?.multiBranchAdminAccess || 'tier_or_paid';
  if (accessMode === 'super_admin_only') return false;
  if (accessMode === 'all_admins') return true;
  // tier_or_paid:
  if (!pricing?.enabled) return true;
  if (school?.allowMultiBranchAdminOverride) return true;
  if (school?.paidAddonIds.includes('addon-multi-branch')) return true;
  if ((school?.extraBranchesPurchased || 0) > 0) return true;
  const tier = getSchoolActiveTier(siteConfig, school);
  if (tier?.allowMultiBranchAdmin) return true;
  if (pricing?.multiBranchMinTierId && school?.pricingTierId === pricing.multiBranchMinTierId) {
    return true;
  }
  return false;
}

export function getBranchRegions(branch: Pick<BranchRecord, 'region' | 'regions'>): string[] {
  const list = Array.isArray(branch.regions) && branch.regions.length > 0 ? branch.regions : [branch.region];
  return Array.from(new Set(list.map((r) => String(r).trim()).filter(Boolean)));
}

export const DEFAULT_REGION_LIST = [
  'Gauteng North',
  'Limpopo',
  'Western Cape',
  'KwaZulu-Natal',
] as const;

export const DEFAULT_COURSE_LIST = [
  'Coding Foundations',
  'Robotics 1',
  'AI Explorers',
  'Web Design',
] as const;

export function getAllAvailableRegions(
  siteConfig?: Pick<PlatformSettings, 'customRegions' | 'pageDropdownOverrides'> | null,
  branches?: Pick<BranchRecord, 'region' | 'regions'>[]
): string[] {
  const configured = Array.isArray(siteConfig?.customRegions) && siteConfig.customRegions.length > 0
    ? siteConfig.customRegions
    : [...DEFAULT_REGION_LIST];
  const hiddenLower = new Set<string>();
  const extraFromOverrides: string[] = [];
  const overridesBySection = siteConfig?.pageDropdownOverrides || {};
  for (const secMap of Object.values(overridesBySection)) {
    const regOv = secMap?.regions;
    if (!regOv) continue;
    for (const h of regOv.hiddenItems || []) hiddenLower.add(h.trim().toLowerCase());
    for (const c of regOv.customItems || []) {
      const trimmed = c.trim();
      if (trimmed) extraFromOverrides.push(trimmed);
    }
  }
  const fromBranches = (branches || []).flatMap((b) => getBranchRegions(b));
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of [...configured, ...extraFromOverrides, ...fromBranches]) {
    const r = String(raw || '').trim();
    if (!r || r === 'All Regions') continue;
    const key = r.toLowerCase();
    if (seen.has(key) || hiddenLower.has(key)) continue;
    seen.add(key);
    result.push(r);
  }
  return result.length > 0 ? result : [...DEFAULT_REGION_LIST];
}

export function getAllAvailableCourses(
  siteConfig?: Pick<PlatformSettings, 'customCourses' | 'pageDropdownOverrides'> | null
): string[] {
  const configured = Array.isArray(siteConfig?.customCourses) && siteConfig.customCourses.length > 0
    ? siteConfig.customCourses
    : [...DEFAULT_COURSE_LIST];
  const hiddenLower = new Set<string>();
  const extraFromOverrides: string[] = [];
  const overridesBySection = siteConfig?.pageDropdownOverrides || {};
  for (const secMap of Object.values(overridesBySection)) {
    const cOv = secMap?.courses;
    if (!cOv) continue;
    for (const h of cOv.hiddenItems || []) hiddenLower.add(h.trim().toLowerCase());
    for (const c of cOv.customItems || []) {
      const trimmed = c.trim();
      if (trimmed) extraFromOverrides.push(trimmed);
    }
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of [...configured, ...extraFromOverrides]) {
    const c = String(raw || '').trim();
    if (!c) continue;
    const key = c.toLowerCase();
    if (seen.has(key) || hiddenLower.has(key)) continue;
    seen.add(key);
    result.push(c);
  }
  return result.length > 0 ? result : [...DEFAULT_COURSE_LIST];
}

export function isSectionEnabledByAddons(
  addons: AddonConfig[] | undefined,
  sec: NavSection,
  school?: SchoolOrganization | null,
  pricingEnabled?: boolean
): boolean {
  if (sec === 'live_classes') {
    return (
      isAddonAccessibleForSchool(addons, 'addon-zoom-live', school, pricingEnabled) ||
      isAddonAccessibleForSchool(addons, 'addon-gmeet-live', school, pricingEnabled)
    );
  }
  const addonId = SECTION_ADDON_MAP[sec];
  if (!addonId) return true;
  return isAddonAccessibleForSchool(addons, addonId, school, pricingEnabled);
}

export function getEffectiveSections(
  effectiveRole: RoleKey,
  user: UserRecord | null,
  addons?: AddonConfig[],
  activeSchool?: SchoolOrganization | null,
  pricingEnabled?: boolean,
  customRoles?: CustomRoleDefinition[],
  previewCustomRoleId?: string | null
): NavSection[] {
  const roleAllowed = ROLE_NAVIGATION[effectiveRole] || ['home', 'overview', 'profile'];
  const isPreviewingOtherRole = user ? user.role !== effectiveRole : false;
  const tenantSchool = effectiveRole === 'super_admin' ? null : activeSchool;

  const activeCustomRole = customRoles?.find((r) =>
    previewCustomRoleId ? r.id === previewCustomRoleId : !isPreviewingOtherRole && user?.customRoleId === r.id
  );

  if (activeCustomRole && (previewCustomRoleId || (user && user.role !== 'super_admin'))) {
    const allowedByCustom = activeCustomRole.allowedSections.filter(
      (sec) =>
        (activeCustomRole.baseRole === 'admin' ||
          !['settings', 'audit', 'branches', 'school_portal'].includes(sec)) &&
        isSectionEnabledByAddons(addons, sec, tenantSchool, pricingEnabled)
    );
    return allowedByCustom.length > 0 ? allowedByCustom : ['home', 'overview', 'profile'];
  }

  const filteredByAddon = roleAllowed.filter((sec) =>
    isSectionEnabledByAddons(addons, sec, tenantSchool, pricingEnabled)
  );

  if (!user || isPreviewingOtherRole || isAdminRole(effectiveRole)) {
    return filteredByAddon;
  }

  const customAllowed = user.accessPolicy?.allowedSections;
  if (!customAllowed || customAllowed.length === 0) {
    return filteredByAddon;
  }

  const merged = ALL_ASSIGNABLE_SECTIONS.filter(
    (sec) =>
      customAllowed.includes(sec) &&
      isSectionEnabledByAddons(addons, sec, tenantSchool, pricingEnabled)
  );
  // Always ensure user can reach home or overview or profile cleanly
  return merged.length > 0 ? merged : ['home', 'profile'];
}

export function canUserAccessSection(
  effectiveRole: RoleKey,
  section: NavSection,
  user: UserRecord | null,
  addons?: AddonConfig[],
  activeSchool?: SchoolOrganization | null,
  pricingEnabled?: boolean,
  customRoles?: CustomRoleDefinition[],
  previewCustomRoleId?: string | null
): boolean {
  return getEffectiveSections(
    effectiveRole,
    user,
    addons,
    activeSchool,
    pricingEnabled,
    customRoles,
    previewCustomRoleId
  ).includes(section);
}

export function canManageUsers(role: RoleKey): boolean {
  return hasPermission(role, 'users:create') || hasPermission(role, 'users:update');
}

export function canCreateRole(actorRole: RoleKey, targetRole: RoleKey): boolean {
  if (actorRole === 'super_admin') return true;
  if (actorRole === 'admin') {
    return targetRole !== 'super_admin' && targetRole !== 'admin';
  }
  return false;
}

export function isSuperAdmin(role: RoleKey): boolean {
  return role === 'super_admin';
}

export function isAdminRole(role: RoleKey): boolean {
  return role === 'super_admin' || role === 'admin';
}

export function canAddOrManageLearners(role: RoleKey): boolean {
  return isAdminRole(role);
}

export function canAllocateLearners(role: RoleKey): boolean {
  return isAdminRole(role);
}

export function canAllocateCoursesOrModules(role: RoleKey): boolean {
  return isAdminRole(role);
}

export function getLinkedLearnerIds(user: UserRecord | null | undefined): string[] {
  return Array.isArray(user?.linkedLearnerIds) ? user.linkedLearnerIds : [];
}

export function isLearnerLinkedToActor(
  actorRole: RoleKey,
  actorUser: UserRecord | null | undefined,
  learnerId: string
): boolean {
  if (!learnerId) return false;
  if (isAdminRole(actorRole)) return true;
  if (actorRole === 'teacher' || actorRole === 'parent') {
    return getLinkedLearnerIds(actorUser).includes(learnerId);
  }
  if (actorRole === 'learner') {
    return actorUser?.id === learnerId;
  }
  return true;
}

export function isCourseAssignedToTeacher(
  actorRole: RoleKey,
  actorUser: UserRecord | null | undefined,
  courseNameOrTitle: string,
  category?: string,
  instructorName?: string
): boolean {
  if (actorRole !== 'teacher') return true;
  if (!actorUser) return false;
  if (instructorName && instructorName === actorUser.displayName) return true;
  const assigned = actorUser.courseIds || [];
  if (assigned.length === 0) return false;
  const targetLower = courseNameOrTitle.trim().toLowerCase();
  const catLower = (category || '').trim().toLowerCase();
  return assigned.some((cid) => {
    const cLower = cid.trim().toLowerCase();
    if (!cLower) return false;
    return (
      cLower === targetLower ||
      targetLower.includes(cLower) ||
      (catLower.length > 0 && (cLower.includes(catLower) || catLower.includes(cLower)))
    );
  });
}

export const REGION_TO_BRANCH_ID: Record<string, string> = {
  'Gauteng North': 'br-gn',
  Limpopo: 'br-lp',
  'Western Cape': 'br-wc',
  'KwaZulu-Natal': 'br-kzn',
};

export function resolveUserBranchId(user: Pick<UserRecord, 'branchId' | 'region'>): string {
  return user.branchId || REGION_TO_BRANCH_ID[user.region] || 'br-gn';
}

export function resolveScopedBranchId(
  effectiveRole: RoleKey,
  user: UserRecord | null,
  selectedBranchId: string,
  multiBranchEnabled: boolean,
  canAdminSwitchBranches = false
): string {
  if (!multiBranchEnabled) return 'all';
  if (effectiveRole === 'super_admin' || (effectiveRole === 'admin' && canAdminSwitchBranches)) {
    return selectedBranchId || 'all';
  }
  return user ? resolveUserBranchId(user) : 'br-gn';
}

export function canBroadcastNotifications(role: RoleKey): boolean {
  return hasPermission(role, 'notifications:send');
}

export function formatZar(amount: number): string {
  return `R${amount.toLocaleString('en-ZA', { maximumFractionDigits: 0 })}`;
}

/** Validates user-supplied or AI-generated URLs on client views: only https:// or #section:<name>. */
export function isSafeActionTarget(raw: string | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (trimmed.startsWith('#section:')) {
    const sec = trimmed.slice('#section:'.length);
    return /^[a-z_]{2,32}$/.test(sec);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
