import type { CustomRoleDefinition, NavSection, RoleKey } from '../types/steamhub';
import { ROLE_NAVIGATION, ROLE_PERMISSIONS } from './rbac';

export const CUSTOM_ROLE_RECOMMENDATION_LABELS = [
  'Least-Privilege Escalation Guard (blocks wildcard * & system settings unless Admin base)',
  'Core Workspace Anchors (always includes Home, Overview, Notifications & Profile)',
  'Smart Module Companion Pairing (auto-links Transport+Messages, Exams+Reports, Canteen+Billing, Courses+Library)',
  'Two-Factor Authentication Enforcement for elevated / transport / finance custom roles',
  'Audit Trail Tagging on all custom role actions',
  'Scoped Permission Alignment matched to selected modules',
] as const;

const COMPANION_SECTION_PAIRS: Partial<Record<NavSection, NavSection[]>> = {
  transport_tracker: ['messages', 'notifications'],
  canteen_wallet: ['billing', 'notifications'],
  courses: ['digital_library', 'content'],
  cbse_exams: ['report_cards'],
  tutor_marketplace: ['parent_booking', 'messages'],
  ai_lessons: ['content', 'courses'],
  finance_accounting: ['billing'],
  staff_payroll: ['attendance'],
};

const SENSITIVE_SECTIONS: NavSection[] = [
  'users',
  'finance_accounting',
  'staff_payroll',
  'billing',
  'transport_tracker',
  'canteen_wallet',
];

const SECTION_PERMISSIONS_MAP: Partial<Record<NavSection, string[]>> = {
  courses: ['courses:read', 'courses:write'],
  live_classes: ['meetings:manage'],
  attendance: ['learners:read:assigned'],
  cbse_exams: ['assessments:write:assigned', 'reports:read'],
  report_cards: ['reports:read'],
  behaviour: ['learners:read:assigned'],
  finance_accounting: ['billing:read', 'billing:write', 'reports:read:finance'],
  billing: ['billing:read', 'billing:write'],
  staff_payroll: ['reports:read:finance'],
  transport_tracker: ['notifications:send', 'messages:assigned'],
  canteen_wallet: ['billing:read'],
  users: ['users:read'],
  analytics: ['analytics:read'],
  messages: ['messages:assigned'],
  notifications: ['notifications:send'],
  meetings: ['meetings:manage'],
};

export interface CustomRoleInput {
  id?: string;
  name: string;
  description: string;
  baseRole: Exclude<RoleKey, 'super_admin'>;
  allowedSections: NavSection[];
  permissions: string[];
  canViewVideos: boolean;
  canUseAssistant: boolean;
  canSaveOffline: boolean;
  canEditProfile: boolean;
  requireTwoFactor?: boolean;
  auditTagged?: boolean;
  recommendationsApplied?: string[];
  createdAt?: string;
}

export function applyAllCustomRoleRecommendations(role: CustomRoleInput): CustomRoleDefinition {
  const now = new Date().toISOString();
  const baseSections = new Set<NavSection>(
    role.allowedSections.length > 0 ? role.allowedSections : ROLE_NAVIGATION[role.baseRole] || ['home', 'overview', 'profile']
  );

  // 1. Core workspace anchors
  baseSections.add('home');
  baseSections.add('overview');
  baseSections.add('notifications');
  baseSections.add('profile');

  // 2. Smart module companion pairing
  for (const sec of Array.from(baseSections)) {
    const companions = COMPANION_SECTION_PAIRS[sec];
    if (companions) {
      companions.forEach((c) => baseSections.add(c));
    }
  }

  // 3. Least-privilege escalation guard
  if (role.baseRole !== 'admin') {
    baseSections.delete('settings');
    baseSections.delete('audit');
    baseSections.delete('branches');
    baseSections.delete('school_portal');
  }

  // 4. Two-Factor recommendation for sensitive roles/modules
  const hasSensitiveBase =
    role.baseRole === 'admin' || role.baseRole === 'regional_manager' || role.baseRole === 'billing_officer';
  const hasSensitiveSection = Array.from(baseSections).some((sec) => SENSITIVE_SECTIONS.includes(sec));

  // 5. Scoped permission alignment (never wildcard '*')
  const permSet = new Set<string>(
    [...(ROLE_PERMISSIONS[role.baseRole] || []), ...(role.permissions || [])].filter((p) => p && p !== '*')
  );
  for (const sec of baseSections) {
    const extraPerms = SECTION_PERMISSIONS_MAP[sec];
    if (extraPerms) {
      extraPerms.forEach((p) => permSet.add(p));
    }
  }

  const slug = role.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);

  return {
    id: role.id || `role-${slug || 'custom'}-${Date.now().toString(36).slice(-4)}`,
    name: role.name.trim(),
    description: role.description.trim(),
    baseRole: role.baseRole,
    allowedSections: Array.from(baseSections),
    permissions: Array.from(permSet).slice(0, 24),
    canViewVideos: role.canViewVideos,
    canUseAssistant: role.canUseAssistant,
    canSaveOffline: role.canSaveOffline,
    canEditProfile: role.canEditProfile,
    requireTwoFactor: Boolean(role.requireTwoFactor || hasSensitiveBase || hasSensitiveSection),
    auditTagged: true,
    recommendationsApplied: [...CUSTOM_ROLE_RECOMMENDATION_LABELS],
    createdAt: role.createdAt || now,
    updatedAt: now,
  };
}

export const RECOMMENDED_CUSTOM_ROLE_TEMPLATES: CustomRoleInput[] = [
  {
    id: 'role-transport-driver',
    name: 'Bus Driver & Transport Officer',
    description:
      'Operates Loctransie GPS live bus tracking, receives parent absence notes, and broadcasts traffic or breakdown alerts.',
    baseRole: 'teacher',
    allowedSections: ['home', 'overview', 'transport_tracker', 'attendance', 'messages', 'notifications', 'profile'],
    permissions: ['learners:read:assigned', 'notifications:send', 'messages:assigned'],
    canViewVideos: false,
    canUseAssistant: true,
    canSaveOffline: true,
    canEditProfile: true,
    requireTwoFactor: true,
  },
  {
    id: 'role-stem-coordinator',
    name: 'STEM Lab & Robotics Coordinator',
    description:
      'Manages Innovator Hub coding suites, robotics courses, AI lesson plans, student portfolios, and digital resources.',
    baseRole: 'teacher',
    allowedSections: [
      'home',
      'overview',
      'hub',
      'courses',
      'ai_lessons',
      'student_portfolio',
      'digital_library',
      'content',
      'leaderboard',
      'notifications',
      'profile',
    ],
    permissions: ['courses:read:assigned', 'courses:write', 'lessons:write:assigned'],
    canViewVideos: true,
    canUseAssistant: true,
    canSaveOffline: true,
    canEditProfile: true,
  },
  {
    id: 'role-tuckshop-clerk',
    name: 'Canteen & Finance Clerk',
    description:
      'Processes student QR canteen wallet purchases, checks parent wallet balances, and assists with family tuition invoices.',
    baseRole: 'billing_officer',
    allowedSections: ['home', 'overview', 'canteen_wallet', 'finance_accounting', 'billing', 'attendance', 'messages', 'notifications', 'profile'],
    permissions: ['billing:read', 'billing:write', 'reports:read:finance'],
    canViewVideos: false,
    canUseAssistant: true,
    canSaveOffline: false,
    canEditProfile: true,
    requireTwoFactor: true,
  },
  {
    id: 'role-campus-librarian',
    name: 'Campus Librarian & Study Lead',
    description:
      'Curates Digital E-Library books, past papers, content library modules, and peer tutoring sessions.',
    baseRole: 'teacher',
    allowedSections: ['home', 'overview', 'digital_library', 'content', 'courses', 'tutor_marketplace', 'pages', 'notifications', 'profile'],
    permissions: ['courses:read', 'learners:read:assigned'],
    canViewVideos: true,
    canUseAssistant: true,
    canSaveOffline: true,
    canEditProfile: true,
  },
  {
    id: 'role-charity-volunteer-lead',
    name: 'Tutor & Foster Charity Coordinator',
    description:
      'Coordinates paid tutors, teacher coaches, PET trainers, and Big Brother / Big Sister foster care mentors.',
    baseRole: 'teacher',
    allowedSections: ['home', 'overview', 'tutor_marketplace', 'alumni_mentorship', 'parent_booking', 'live_classes', 'behaviour', 'messages', 'notifications', 'profile'],
    permissions: ['meetings:manage', 'messages:assigned', 'notifications:send'],
    canViewVideos: true,
    canUseAssistant: true,
    canSaveOffline: true,
    canEditProfile: true,
  },
  {
    id: 'role-exam-hod',
    name: 'Academic HOD & Exam Controller',
    description:
      'Oversees CBSE exams, automated PDF report cards, clash-free timetables, staff attendance, and regional analytics.',
    baseRole: 'regional_manager',
    allowedSections: [
      'home',
      'overview',
      'analytics',
      'cbse_exams',
      'report_cards',
      'smart_timetable',
      'ai_lessons',
      'staff_payroll',
      'users',
      'notifications',
      'profile',
    ],
    permissions: ['analytics:read', 'reports:read:region', 'assessments:write:assigned', 'notifications:send'],
    canViewVideos: true,
    canUseAssistant: true,
    canSaveOffline: true,
    canEditProfile: true,
    requireTwoFactor: true,
  },
];
