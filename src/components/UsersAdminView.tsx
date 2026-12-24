import React, { useMemo, useState } from 'react';
import { Plus, Search, Download, UserCheck, UserX, SlidersHorizontal, X, Shield } from 'lucide-react';
import type {
  BranchRecord,
  CustomRoleDefinition,
  NavSection,
  RegionName,
  RoleKey,
  SteamApp,
  UserAccessPolicy,
  UserRecord,
} from '../types/steamhub';
import {
  ALL_ASSIGNABLE_SECTIONS,
  ROLE_LABELS,
  ROLE_NAVIGATION,
  canAddOrManageLearners,
  canAllocateLearners,
  canCreateRole,
  isAdminRole,
  resolveUserBranchId,
} from '../utils/rbac';
import { toCsvString } from '../utils/analytics';
import { downloadCsvFile, formatRelativeTime } from '../utils/storage';
import { COURSES, REGIONS } from '../data/seedData';
import { Avatar } from './Avatar';

interface UsersAdminViewProps {
  users: UserRecord[];
  branches?: BranchRecord[];
  customRoles?: CustomRoleDefinition[];
  scopedBranchId?: string;
  apps: SteamApp[];
  availableCourses: string[];
  availableRegions?: string[];
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  onCreateUser: (payload: {
    displayName: string;
    username: string;
    email: string;
    role: RoleKey;
    customRoleId?: string;
    region: Exclude<RegionName, 'All Regions'>;
    branchId?: string;
    courseIds?: string[];
    appIds?: string[];
    accessPolicy?: UserAccessPolicy;
  }) => void;
  onUpdateRole: (userId: string, role: RoleKey, customRoleId?: string) => void;
  onToggleStatus: (userId: string) => void;
  onUpdateAccessPolicy: (
    userId: string,
    payload: {
      courseIds: string[];
      appIds: string[];
      linkedLearnerIds?: string[];
      accessPolicy?: UserAccessPolicy;
    }
  ) => void;
}

const ALL_ROLES: RoleKey[] = [
  'super_admin',
  'admin',
  'regional_manager',
  'teacher',
  'learner',
  'parent',
  'billing_officer',
  'driver',
];

const SECTION_LABELS: Record<NavSection, string> = {
  home: 'Home Page',
  overview: 'Overview',
  school_portal: 'My School',
  branches: 'Branches',
  analytics: 'Analytics',
  hub: 'Innovator Hub',
  content: 'Content Library',
  courses: 'Online Courses',
  live_classes: 'Live Classes',
  attendance: 'QR Attendance',
  cbse_exams: 'CBSE Exams',
  behaviour: 'Behaviour',
  whatsapp_alerts: 'WhatsApp Alerts',
  ai_lessons: 'AI Lesson Planner',
  finance_accounting: 'Finance & Tuition',
  student_portfolio: 'Student Portfolio',
  report_cards: 'Report Cards',
  staff_payroll: 'Staff Payroll',
  parent_booking: 'Parent Bookings',
  transport_tracker: 'Loctransie Transport',
  canteen_wallet: 'Canteen Wallet',
  smart_timetable: 'Smart Timetable',
  digital_library: 'Digital Library',
  alumni_mentorship: 'Alumni & Mentors',
  tutor_marketplace: 'Tutors & Volunteers',
  mobile_app: 'Mobile App',
  pages: 'Custom Pages',
  custom_module: 'Workspace Modules',
  forms: 'Campus Forms',
  groups: 'Groups',
  users: 'Users & RBAC',
  meetings: 'Meetings',
  messages: 'Messages',
  billing: 'Billing',
  leaderboard: 'Leaderboard',
  notifications: 'Notifications',
  settings: 'Settings & Addons',
  audit: 'Audit Log',
  profile: 'Profile',
};

function defaultSectionsForRole(role: RoleKey): NavSection[] {
  return ALL_ASSIGNABLE_SECTIONS.filter((sec) => (ROLE_NAVIGATION[role] || []).includes(sec));
}

export const UsersAdminView: React.FC<UsersAdminViewProps> = ({
  users,
  branches = [],
  customRoles = [],
  scopedBranchId = 'all',
  apps,
  availableCourses,
  availableRegions,
  activeUser,
  effectiveRole,
  onCreateUser,
  onUpdateRole,
  onToggleStatus,
  onUpdateAccessPolicy,
}) => {
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | RoleKey>('all');
  const [regionFilter, setRegionFilter] = useState<RegionName>('All Regions');
  const [showCreate, setShowCreate] = useState(false);

  // Create form state
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<RoleKey>('learner');
  const [customRoleId, setCustomRoleId] = useState<string>('');
  const [region, setRegion] = useState<Exclude<RegionName, 'All Regions'>>('Gauteng North');
  const [createPreset, setCreatePreset] = useState<'standard' | 'focused' | 'readonly'>('standard');

  // Edit profile access limits modal state
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [draftSections, setDraftSections] = useState<NavSection[]>([]);
  const [draftCourses, setDraftCourses] = useState<string[]>([]);
  const [draftApps, setDraftApps] = useState<string[]>([]);
  const [draftCanViewVideos, setDraftCanViewVideos] = useState(true);
  const [draftCanUseAssistant, setDraftCanUseAssistant] = useState(true);
  const [draftCanSaveOffline, setDraftCanSaveOffline] = useState(true);
  const [draftCanEditProfile, setDraftCanEditProfile] = useState(true);
  const [draftLinkedLearners, setDraftLinkedLearners] = useState<string[]>([]);
  const [draftNotes, setDraftNotes] = useState('');

  const courseOptions = availableCourses.length > 0 ? availableCourses : [...COURSES];
  const regionOptions = useMemo(() => {
    if (availableRegions && availableRegions.length > 0) return availableRegions;
    return Array.from(new Set([...REGIONS, ...branches.map((b) => b.region)])).filter(Boolean);
  }, [availableRegions, branches]);
  const canAdmin = isAdminRole(effectiveRole) && canAddOrManageLearners(effectiveRole);
  const canAllocate = canAllocateLearners(effectiveRole);
  const learnerDirectory = useMemo(() => users.filter((u) => u.role === 'learner'), [users]);

  const visibleUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (effectiveRole !== 'super_admin' && activeUser.schoolId && u.schoolId && u.schoolId !== activeUser.schoolId) {
        return false;
      }
      if (scopedBranchId !== 'all' && resolveUserBranchId(u) !== scopedBranchId) {
        return false;
      }
      if (!canAdmin && effectiveRole === 'regional_manager' && u.region !== activeUser.region) {
        return false;
      }
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (regionFilter !== 'All Regions' && u.region !== regionFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.region.toLowerCase().includes(q)
      );
    });
  }, [users, scopedBranchId, query, roleFilter, regionFilter, canAdmin, effectiveRole, activeUser.region, activeUser.schoolId]);

  const openAccessEditor = (u: UserRecord) => {
    setEditingUser(u);
    setDraftSections(
      u.accessPolicy?.allowedSections?.length
        ? [...u.accessPolicy.allowedSections]
        : defaultSectionsForRole(u.role)
    );
    setDraftCourses(u.courseIds.length > 0 ? [...u.courseIds] : [...courseOptions]);
    setDraftApps(
      u.accessPolicy && u.appIds.length > 0
        ? [...u.appIds]
        : apps.filter((a) => a.enabled).map((a) => a.id)
    );
    setDraftCanViewVideos(u.accessPolicy?.canViewVideos !== false);
    setDraftCanUseAssistant(u.accessPolicy?.canUseAssistant !== false);
    setDraftCanSaveOffline(u.accessPolicy?.canSaveOffline !== false);
    setDraftCanEditProfile(u.accessPolicy?.canEditProfile !== false);
    setDraftLinkedLearners([...(u.linkedLearnerIds || [])]);
    setDraftNotes(u.accessPolicy?.notes || '');
  };

  const applyAccessPreset = (preset: 'full' | 'focused' | 'readonly') => {
    if (!editingUser) return;
    if (preset === 'full') {
      setDraftSections(defaultSectionsForRole(editingUser.role));
      setDraftCourses([...courseOptions]);
      setDraftApps(apps.filter((a) => a.enabled).map((a) => a.id));
      setDraftCanViewVideos(true);
      setDraftCanUseAssistant(true);
      setDraftCanSaveOffline(true);
      setDraftCanEditProfile(true);
    } else if (preset === 'focused') {
      setDraftSections(['home', 'content', 'hub', 'profile']);
      setDraftCourses(courseOptions.slice(0, 2));
      setDraftApps(['makecode', 'scratch', 'python']);
      setDraftCanViewVideos(true);
      setDraftCanUseAssistant(true);
      setDraftCanSaveOffline(false);
      setDraftCanEditProfile(true);
    } else {
      setDraftSections(['home', 'content', 'profile']);
      setDraftCourses(courseOptions.slice(0, 1));
      setDraftApps([]);
      setDraftCanViewVideos(false);
      setDraftCanUseAssistant(false);
      setDraftCanSaveOffline(false);
      setDraftCanEditProfile(false);
    }
  };

  const handleSaveLimits = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || !canAllocate) return;
    const ensuredSections: NavSection[] = draftSections.length > 0 ? draftSections : ['home', 'profile'];
    const canHoldLinkedLearners = editingUser.role === 'teacher' || editingUser.role === 'parent';
    onUpdateAccessPolicy(editingUser.id, {
      courseIds: draftCourses,
      appIds: draftApps,
      ...(canHoldLinkedLearners ? { linkedLearnerIds: draftLinkedLearners } : {}),
      accessPolicy: {
        allowedSections: ensuredSections,
        canViewVideos: draftCanViewVideos,
        canUseAssistant: draftCanUseAssistant,
        canSaveOffline: draftCanSaveOffline,
        canEditProfile: draftCanEditProfile,
        notes: draftNotes.trim() || undefined,
      },
    });
    setEditingUser(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdmin) return;
    if (!displayName.trim() || !username.trim()) return;

    let accessPolicy: UserAccessPolicy | undefined;
    let initialCourses = [...courseOptions];
    let initialApps = ['makecode', 'scratch', 'tinkercad', 'codeorg'];

    if (createPreset === 'focused') {
      initialCourses = courseOptions.slice(0, 2);
      initialApps = ['makecode', 'scratch', 'python'];
      accessPolicy = {
        allowedSections: ['home', 'content', 'hub', 'profile'],
        canViewVideos: true,
        canUseAssistant: true,
        canSaveOffline: false,
        canEditProfile: true,
        notes: 'Focused curriculum preset',
      };
    } else if (createPreset === 'readonly') {
      initialCourses = courseOptions.slice(0, 1);
      initialApps = [];
      accessPolicy = {
        allowedSections: ['home', 'content', 'profile'],
        canViewVideos: false,
        canUseAssistant: false,
        canSaveOffline: false,
        canEditProfile: false,
        notes: 'Exam / restricted read-only profile',
      };
    }

    const selectedCustom = customRoleId
      ? customRoles.find((cr) => cr.id === customRoleId)
      : undefined;

    if (selectedCustom) {
      accessPolicy = {
        allowedSections: selectedCustom.allowedSections,
        canViewVideos: selectedCustom.canViewVideos,
        canUseAssistant: selectedCustom.canUseAssistant,
        canSaveOffline: selectedCustom.canSaveOffline,
        canEditProfile: selectedCustom.canEditProfile,
        notes: `Custom role: ${selectedCustom.name}`,
      };
    }

    onCreateUser({
      displayName: displayName.trim(),
      username: username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, ''),
      email: email.trim() || `${username.trim().toLowerCase()}@steam4kids.example`,
      role: selectedCustom ? selectedCustom.baseRole : role,
      ...(selectedCustom ? { customRoleId: selectedCustom.id } : {}),
      region,
      branchId:
        branches.find((b) => b.region === region)?.id ||
        (scopedBranchId !== 'all' ? scopedBranchId : resolveUserBranchId(activeUser)),
      courseIds: initialCourses,
      appIds: initialApps,
      accessPolicy,
    });
    setDisplayName('');
    setUsername('');
    setEmail('');
    setRole('learner');
    setCustomRoleId('');
    setCreatePreset('standard');
    setShowCreate(false);
  };

  const resolveRoleLabel = (u: UserRecord): string => {
    if (u.customRoleId) {
      const cr = customRoles.find((c) => c.id === u.customRoleId);
      if (cr) return `${cr.name} (${ROLE_LABELS[u.role]})`;
    }
    return ROLE_LABELS[u.role];
  };

  const handleExport = () => {
    const headers = ['Name', 'Username', 'Email', 'Role', 'Region', 'Status', 'Access Limits', 'Points'];
    const rows = visibleUsers.map((u) => [
      u.displayName,
      u.username,
      u.email,
      resolveRoleLabel(u),
      u.region,
      u.status,
      u.accessPolicy ? 'Custom policy' : 'Standard role',
      u.points,
    ]);
    downloadCsvFile('steamhub-users.csv', toCsvString(headers, rows));
  };

  const toggleItem = <T extends string>(list: T[], val: T, setter: (next: T[]) => void) => {
    setter(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Role-based access control · {visibleUsers.length} account{visibleUsers.length === 1 ? '' : 's'}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Users and permissions
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Create accounts, assign roles and regional hubs, and limit what individual user profiles can open or download.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
          {canAdmin && (
            <button
              type="button"
              onClick={() => setShowCreate((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add user
            </button>
          )}
        </div>
      </div>

      {canAdmin && showCreate && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 grid sm:grid-cols-2 lg:grid-cols-6 gap-4"
        >
          <div>
            <label htmlFor="usr-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Full name
            </label>
            <input
              id="usr-name"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Karabo Sithole"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="usr-handle" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Username
            </label>
            <input
              id="usr-handle"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="karabo.sithole"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="usr-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Email
            </label>
            <input
              id="usr-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="karabo@steam4kids.example"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="usr-role" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Role
            </label>
            <select
              id="usr-role"
              value={customRoleId ? `custom:${customRoleId}` : role}
              onChange={(e) => {
                const val = e.target.value;
                if (val.startsWith('custom:')) {
                  const id = val.slice('custom:'.length);
                  const found = customRoles.find((cr) => cr.id === id);
                  setCustomRoleId(id);
                  if (found) setRole(found.baseRole);
                } else {
                  setCustomRoleId('');
                  setRole(val as RoleKey);
                }
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <optgroup label="Standard Roles">
                {ALL_ROLES.filter((r) => canCreateRole(effectiveRole, r)).map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </optgroup>
              {customRoles.length > 0 && (
                <optgroup label="Custom Roles">
                  {customRoles
                    .filter((cr) => canCreateRole(effectiveRole, cr.baseRole))
                    .map((cr) => (
                      <option key={cr.id} value={`custom:${cr.id}`}>
                        {cr.name} (Base: {ROLE_LABELS[cr.baseRole]})
                      </option>
                    ))}
                </optgroup>
              )}
            </select>
          </div>
          <div>
            <label htmlFor="usr-region" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Region
            </label>
            <select
              id="usr-region"
              value={region}
              onChange={(e) => setRegion(e.target.value as Exclude<RegionName, 'All Regions'>)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {regionOptions.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="usr-preset" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Profile limit preset
            </label>
            <select
              id="usr-preset"
              value={createPreset}
              onChange={(e) => setCreatePreset(e.target.value as 'standard' | 'focused' | 'readonly')}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="standard">Standard role access</option>
              <option value="focused">Focused study (Hub + Content)</option>
              <option value="readonly">Exam read-only (No videos/AI)</option>
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B5BDB] text-white hover:bg-[#324FC4] cursor-pointer"
            >
              Create account
            </button>
          </div>
        </form>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, username, email…"
            aria-label="Search users"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] text-sm text-slate-900 dark:text-slate-100"
          />
        </div>
        <select
          aria-label="Filter users by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'all' | RoleKey)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-800 dark:text-slate-200"
        >
          <option value="all">All roles</option>
          {ALL_ROLES.map((r) => (
            <option key={r} value={r}>{ROLE_LABELS[r]}</option>
          ))}
        </select>
        {canAdmin && (
          <select
            aria-label="Filter users by region"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value as RegionName)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-800 dark:text-slate-200"
          >
            <option value="All Regions">All regions</option>
            {regionOptions.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        )}
      </div>

      {/* Users table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">User</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Region</th>
              <th className="py-3 px-4">Profile scope</th>
              <th className="py-3 px-4">Last active</th>
              <th className="py-3 px-4">Status</th>
              {canAdmin && <th className="py-3 px-4 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {visibleUsers.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="py-3 px-4 whitespace-nowrap">
                  <div className="flex items-center gap-3">
                    <Avatar name={u.displayName} emoji={u.avatarEmoji} src={u.avatarUrl} size="sm" />
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{u.displayName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{u.username} · {u.email}</div>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-4 whitespace-nowrap">
                  {canAdmin && u.id !== activeUser.id ? (
                    <select
                      aria-label={`Change role for ${u.displayName}`}
                      value={
                        u.customRoleId && customRoles.some((cr) => cr.id === u.customRoleId)
                          ? `custom:${u.customRoleId}`
                          : u.role
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val.startsWith('custom:')) {
                          const id = val.slice('custom:'.length);
                          const cr = customRoles.find((item) => item.id === id);
                          if (cr) {
                            onUpdateRole(u.id, cr.baseRole, cr.id);
                          }
                        } else {
                          onUpdateRole(u.id, val as RoleKey, undefined);
                        }
                      }}
                      className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-medium text-slate-800 dark:text-slate-200"
                    >
                      <optgroup label="Standard Roles">
                        {ALL_ROLES.map((r) => (
                          <option key={r} value={r} disabled={!canCreateRole(effectiveRole, r) && r !== u.role}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </optgroup>
                      {customRoles.length > 0 && (
                        <optgroup label="Custom Roles">
                          {customRoles.map((cr) => (
                            <option
                              key={cr.id}
                              value={`custom:${cr.id}`}
                              disabled={!canCreateRole(effectiveRole, cr.baseRole) && u.customRoleId !== cr.id}
                            >
                              {cr.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  ) : (
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {resolveRoleLabel(u)}
                    </span>
                  )}
                </td>
                <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                  {u.region}
                </td>
                <td className="py-3 px-4 text-xs whitespace-nowrap">
                  {u.accessPolicy ? (
                    <span className="font-medium text-amber-700 dark:text-amber-300">
                      Custom ({u.accessPolicy.allowedSections?.length || 0} tabs · {u.courseIds.length} courses)
                    </span>
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400">Default role access</span>
                  )}
                </td>
                <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {formatRelativeTime(u.lastActiveAt)}
                </td>
                <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                  <span
                    className={
                      u.status === 'active'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }
                  >
                    {u.status === 'active' ? 'Active' : 'Disabled'}
                  </span>
                </td>
                {canAdmin && (
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-3">
                      {!isAdminRole(u.role) && (
                        <button
                          type="button"
                          onClick={() => openAccessEditor(u)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B5BDB] dark:text-[#7493FF] hover:underline cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                          Limits
                        </button>
                      )}
                      {u.id !== activeUser.id && (
                        <button
                          type="button"
                          onClick={() => onToggleStatus(u.id)}
                          className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer ${
                            u.status === 'active'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {u.status === 'active' ? (
                            <>
                              <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                              Disable
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              Enable
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Per-Profile Access Limits Editor Modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="limits-title"
        >
          <form
            onSubmit={handleSaveLimits}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Profile access control · {ROLE_LABELS[editingUser.role]}
                </p>
                <h2 id="limits-title" className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                  Limit access for {editingUser.displayName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                aria-label="Close access limits modal"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick presets */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 mr-1">
                Presets:
              </span>
              <button
                type="button"
                onClick={() => applyAccessPreset('full')}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Full role defaults
              </button>
              <button
                type="button"
                onClick={() => applyAccessPreset('focused')}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Focused study
              </button>
              <button
                type="button"
                onClick={() => applyAccessPreset('readonly')}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Exam read-only
              </button>
            </div>

            {/* Capability toggles */}
            <div className="grid sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftCanViewVideos}
                  onChange={(e) => setDraftCanViewVideos(e.target.checked)}
                  className="w-4 h-4 accent-[#3B5BDB]"
                />
                Allow protected video playback
              </label>
              <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftCanUseAssistant}
                  onChange={(e) => setDraftCanUseAssistant(e.target.checked)}
                  className="w-4 h-4 accent-[#3B5BDB]"
                />
                Allow Gemini AI assistant
              </label>
              <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftCanSaveOffline}
                  onChange={(e) => setDraftCanSaveOffline(e.target.checked)}
                  className="w-4 h-4 accent-[#3B5BDB]"
                />
                Allow offline lesson caching
              </label>
              <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftCanEditProfile}
                  onChange={(e) => setDraftCanEditProfile(e.target.checked)}
                  className="w-4 h-4 accent-[#3B5BDB]"
                />
                Allow profile name/photo edits
              </label>
            </div>

            {/* Allowed navigation tabs */}
            <div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Allowed sidebar sections
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ALL_ASSIGNABLE_SECTIONS.map((sec) => (
                  <label
                    key={sec}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={draftSections.includes(sec)}
                      onChange={() => toggleItem(draftSections, sec, setDraftSections)}
                      className="accent-[#3B5BDB]"
                    />
                    {SECTION_LABELS[sec]}
                  </label>
                ))}
              </div>
            </div>

            {/* Assigned courses */}
            <div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Accessible courses ({draftCourses.length} selected)
              </p>
              <div className="flex flex-wrap gap-2">
                {courseOptions.map((c) => (
                  <label
                    key={c}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={draftCourses.includes(c)}
                      onChange={() => toggleItem(draftCourses, c, setDraftCourses)}
                      className="accent-[#3B5BDB]"
                    />
                    {c}
                  </label>
                ))}
              </div>
            </div>

            {/* Allowed Innovator Hub apps */}
            <div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Allowed Innovator Hub tools ({draftApps.length} selected)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-1">
                {apps.map((app) => (
                  <label
                    key={app.id}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={draftApps.includes(app.id)}
                      onChange={() => toggleItem(draftApps, app.id, setDraftApps)}
                      className="accent-[#3B5BDB]"
                    />
                    <span className="truncate">{app.name}</span>
                  </label>
                ))}
              </div>
            </div>

            {canAllocate && (editingUser.role === 'teacher' || editingUser.role === 'parent') && (
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Linked learners ({draftLinkedLearners.length} selected)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                  {learnerDirectory.map((lrn) => (
                    <label
                      key={lrn.id}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={draftLinkedLearners.includes(lrn.id)}
                        onChange={() =>
                          toggleItem(draftLinkedLearners, lrn.id, setDraftLinkedLearners)
                        }
                        className="accent-[#3B5BDB]"
                      />
                      <span className="truncate">
                        {lrn.displayName} ({lrn.region})
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label htmlFor="limit-notes" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Restriction note (optional)
              </label>
              <input
                id="limit-notes"
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
                placeholder="Reason or cohort schedule note…"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  onUpdateAccessPolicy(editingUser.id, {
                    courseIds: courseOptions,
                    appIds: apps.filter((a) => a.enabled).map((a) => a.id),
                    accessPolicy: undefined,
                  });
                  setEditingUser(null);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                Reset to standard role access
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white cursor-pointer"
                >
                  Save profile limits
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
