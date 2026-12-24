import React, { useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type { CustomRoleDefinition, NavSection, RoleKey } from '../types/steamhub';
import { ALL_ASSIGNABLE_SECTIONS, ROLE_LABELS, ROLE_NAVIGATION } from '../utils/rbac';
import {
  CUSTOM_ROLE_RECOMMENDATION_LABELS,
  RECOMMENDED_CUSTOM_ROLE_TEMPLATES,
  applyAllCustomRoleRecommendations,
  type CustomRoleInput,
} from '../utils/customRoles';

interface CustomRolesManagerProps {
  customRoles: CustomRoleDefinition[];
  sectionLabels: Record<NavSection, string>;
  canSuperToggle: boolean;
  onSaveCustomRoles: (nextRoles: CustomRoleDefinition[], auditLabel: string) => void;
  onNavigateToUsers?: () => void;
}

const BASE_ROLE_OPTIONS: Exclude<RoleKey, 'super_admin'>[] = [
  'teacher',
  'admin',
  'regional_manager',
  'billing_officer',
  'driver',
  'learner',
  'parent',
];

const PERMISSION_OPTIONS = [
  'analytics:read',
  'users:read',
  'courses:read',
  'courses:write',
  'lessons:write:assigned',
  'assessments:write:assigned',
  'learners:read:assigned',
  'reports:read',
  'reports:read:finance',
  'billing:read',
  'billing:write',
  'notifications:send',
  'meetings:manage',
  'messages:assigned',
] as const;

export const CustomRolesManager: React.FC<CustomRolesManagerProps> = ({
  customRoles,
  sectionLabels,
  canSuperToggle,
  onSaveCustomRoles,
  onNavigateToUsers,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [baseRole, setBaseRole] = useState<Exclude<RoleKey, 'super_admin'>>('teacher');
  const [allowedSections, setAllowedSections] = useState<NavSection[]>([
    'home',
    'overview',
    'notifications',
    'profile',
  ]);
  const [permissions, setPermissions] = useState<string[]>(['learners:read:assigned']);
  const [canViewVideos, setCanViewVideos] = useState(true);
  const [canUseAssistant, setCanUseAssistant] = useState(true);
  const [canSaveOffline, setCanSaveOffline] = useState(true);
  const [canEditProfile, setCanEditProfile] = useState(true);
  const [requireTwoFactor, setRequireTwoFactor] = useState(false);
  const [auditTagged, setAuditTagged] = useState(true);
  const [recommendationsApplied, setRecommendationsApplied] = useState<string[]>([]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setBaseRole('teacher');
    setAllowedSections(['home', 'overview', 'notifications', 'profile']);
    setPermissions(['learners:read:assigned']);
    setCanViewVideos(true);
    setCanUseAssistant(true);
    setCanSaveOffline(true);
    setCanEditProfile(true);
    setRequireTwoFactor(false);
    setAuditTagged(true);
    setRecommendationsApplied([]);
  };

  const loadRoleIntoForm = (item: CustomRoleInput | CustomRoleDefinition, isExistingEdit = false) => {
    setEditingId(isExistingEdit && item.id ? item.id : null);
    setName(item.name);
    setDescription(item.description);
    setBaseRole(item.baseRole);
    setAllowedSections([...item.allowedSections]);
    setPermissions([...item.permissions]);
    setCanViewVideos(item.canViewVideos);
    setCanUseAssistant(item.canUseAssistant);
    setCanSaveOffline(item.canSaveOffline);
    setCanEditProfile(item.canEditProfile);
    setRequireTwoFactor(Boolean(item.requireTwoFactor));
    setAuditTagged(item.auditTagged !== false);
    setRecommendationsApplied(item.recommendationsApplied ? [...item.recommendationsApplied] : []);
  };

  const handleApplyRecommendationsToDraft = () => {
    const recommended = applyAllCustomRoleRecommendations({
      id: editingId || undefined,
      name: name.trim() || 'Custom Staff Role',
      description: description.trim() || 'Custom role with all recommended safeguards and module pairings enabled.',
      baseRole,
      allowedSections,
      permissions,
      canViewVideos,
      canUseAssistant,
      canSaveOffline,
      canEditProfile,
      requireTwoFactor,
      auditTagged,
    });
    setName(recommended.name);
    setDescription(recommended.description);
    setAllowedSections(recommended.allowedSections);
    setPermissions(recommended.permissions);
    setRequireTwoFactor(Boolean(recommended.requireTwoFactor));
    setAuditTagged(true);
    setRecommendationsApplied(recommended.recommendationsApplied);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSuperToggle || !name.trim()) return;
    const now = new Date().toISOString();
    const existing = editingId ? customRoles.find((r) => r.id === editingId) : undefined;
    const recommended = applyAllCustomRoleRecommendations({
      id: editingId || undefined,
      name,
      description,
      baseRole,
      allowedSections,
      permissions,
      canViewVideos,
      canUseAssistant,
      canSaveOffline,
      canEditProfile,
      requireTwoFactor,
      auditTagged,
      createdAt: existing?.createdAt || now,
    });

    const finalRole: CustomRoleDefinition =
      recommendationsApplied.length > 0
        ? recommended
        : {
            ...recommended,
            allowedSections: Array.from(new Set<NavSection>([...allowedSections, 'home', 'profile'])),
            permissions: permissions.filter((p) => p && p !== '*'),
            requireTwoFactor,
            auditTagged,
            recommendationsApplied: [],
          };

    const nextList = existing
      ? customRoles.map((r) => (r.id === existing.id ? finalRole : r))
      : [...customRoles, finalRole];

    onSaveCustomRoles(
      nextList,
      existing ? `Updated custom role "${finalRole.name}"` : `Created custom role "${finalRole.name}"`
    );
    resetForm();
  };

  const handleAddTemplate = (tpl: CustomRoleInput) => {
    if (!canSuperToggle) return;
    const built = applyAllCustomRoleRecommendations(tpl);
    if (customRoles.some((r) => r.id === built.id || r.name.toLowerCase() === built.name.toLowerCase())) {
      const updated = customRoles.map((r) => (r.id === built.id ? built : r));
      onSaveCustomRoles(updated, `Applied all recommendations to custom role "${built.name}"`);
      return;
    }
    onSaveCustomRoles([...customRoles, built], `Created recommended custom role "${built.name}"`);
  };

  const handleProvisionAllRecommended = () => {
    if (!canSuperToggle) return;
    const byId = new Map(customRoles.map((r) => [r.id, r]));
    for (const tpl of RECOMMENDED_CUSTOM_ROLE_TEMPLATES) {
      const built = applyAllCustomRoleRecommendations(tpl);
      byId.set(built.id, built);
    }
    onSaveCustomRoles(
      Array.from(byId.values()),
      'Added all 6 recommended custom roles with safeguards'
    );
  };

  const toggleSection = (sec: NavSection) => {
    setAllowedSections((prev) =>
      prev.includes(sec) ? prev.filter((item) => item !== sec) : [...prev, sec]
    );
  };

  const togglePermission = (perm: string) => {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((item) => item !== perm) : [...prev, perm]
    );
  };

  return (
    <div className="space-y-6">
      {/* Custom Role Creator & Editor */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Super Administrator Custom RBAC Builder
            </p>
            <h3 className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-100">
              {editingId ? 'Edit custom role' : 'Create custom role'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Define tailored roles with exact navigation modules, capabilities, and recommended security safeguards.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canSuperToggle && (
              <button
                type="button"
                onClick={handleApplyRecommendationsToDraft}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Apply all recommendations
              </button>
            )}
            {onNavigateToUsers && (
              <button
                type="button"
                onClick={onNavigateToUsers}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                Assign to users
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cr-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Custom role name
              </label>
              <input
                id="cr-name"
                required
                disabled={!canSuperToggle}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Robotics Lab Coordinator"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="cr-base" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Base capability tier
              </label>
              <select
                id="cr-base"
                disabled={!canSuperToggle}
                value={baseRole}
                onChange={(e) => {
                  const nextBase = e.target.value as Exclude<RoleKey, 'super_admin'>;
                  setBaseRole(nextBase);
                  if (!editingId && allowedSections.length <= 4) {
                    setAllowedSections(
                      ALL_ASSIGNABLE_SECTIONS.filter((sec) =>
                        (ROLE_NAVIGATION[nextBase] || []).includes(sec)
                      )
                    );
                  }
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                {BASE_ROLE_OPTIONS.map((rk) => (
                  <option key={rk} value={rk}>
                    {ROLE_LABELS[rk]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cr-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Role responsibility summary
              </label>
              <input
                id="cr-desc"
                disabled={!canSuperToggle}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What this custom role manages…"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-60"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Allowed portal &amp; addon sections ({allowedSections.length} selected)
              </span>
              {canSuperToggle && (
                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setAllowedSections([...ALL_ASSIGNABLE_SECTIONS])}
                    className="text-[#3B5BDB] dark:text-[#7493FF] font-semibold hover:underline cursor-pointer"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllowedSections(['home', 'overview', 'notifications', 'profile'])}
                    className="text-slate-500 dark:text-slate-400 font-semibold hover:underline cursor-pointer"
                  >
                    Reset minimal
                  </button>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-56 overflow-y-auto p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
              {ALL_ASSIGNABLE_SECTIONS.map((sec) => (
                <label
                  key={sec}
                  className="inline-flex items-center gap-2 text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    disabled={!canSuperToggle}
                    checked={allowedSections.includes(sec)}
                    onChange={() => toggleSection(sec)}
                    className="w-3.5 h-3.5 accent-[#3B5BDB]"
                  />
                  <span className="truncate">{sectionLabels[sec] || sec}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Scoped API &amp; workspace permissions ({permissions.length} selected)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
              {PERMISSION_OPTIONS.map((perm) => (
                <label
                  key={perm}
                  className="inline-flex items-center gap-2 text-[11px] font-mono text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    disabled={!canSuperToggle}
                    checked={permissions.includes(perm)}
                    onChange={() => togglePermission(perm)}
                    className="w-3.5 h-3.5 accent-[#3B5BDB]"
                  />
                  <span className="truncate">{perm}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F172A]">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canSuperToggle}
                checked={canViewVideos}
                onChange={(e) => setCanViewVideos(e.target.checked)}
                className="w-4 h-4 accent-[#3B5BDB]"
              />
              Can stream protected videos
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canSuperToggle}
                checked={canUseAssistant}
                onChange={(e) => setCanUseAssistant(e.target.checked)}
                className="w-4 h-4 accent-[#3B5BDB]"
              />
              Can use SteamHub Assistant
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canSuperToggle}
                checked={canSaveOffline}
                onChange={(e) => setCanSaveOffline(e.target.checked)}
                className="w-4 h-4 accent-[#3B5BDB]"
              />
              Can cache offline reading
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canSuperToggle}
                checked={canEditProfile}
                onChange={(e) => setCanEditProfile(e.target.checked)}
                className="w-4 h-4 accent-[#3B5BDB]"
              />
              Can edit personal profile
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canSuperToggle}
                checked={requireTwoFactor}
                onChange={(e) => setRequireTwoFactor(e.target.checked)}
                className="w-4 h-4 accent-[#3B5BDB]"
              />
              Recommend / Require 2FA sign-in
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canSuperToggle}
                checked={auditTagged}
                onChange={(e) => setAuditTagged(e.target.checked)}
                className="w-4 h-4 accent-[#3B5BDB]"
              />
              Enable audit trail tagging
            </label>
          </div>

          {recommendationsApplied.length > 0 && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                All {recommendationsApplied.length} custom role recommendations applied
              </div>
              <ul className="grid sm:grid-cols-2 gap-1 text-[11px] text-emerald-900 dark:text-emerald-200/90">
                {recommendationsApplied.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {canSuperToggle && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                {editingId ? 'Save custom role changes' : 'Create custom role'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Cancel editing
                </button>
              )}
            </div>
          )}
        </form>
      </section>

      {/* Recommended Custom Role Templates + One-Click Provision All */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Recommended custom roles &amp; safeguards
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Pre-configured operational roles with companion module pairing, least-privilege escalation checks, 2FA, and audit logging.
            </p>
          </div>
          {canSuperToggle && (
            <button
              type="button"
              onClick={handleProvisionAllRecommended}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Add all recommended roles ({RECOMMENDED_CUSTOM_ROLE_TEMPLATES.length})
            </button>
          )}
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {RECOMMENDED_CUSTOM_ROLE_TEMPLATES.map((tpl) => {
            const exists = customRoles.some((r) => r.id === tpl.id);
            return (
              <article
                key={tpl.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F172A] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Base: {ROLE_LABELS[tpl.baseRole]}</span>
                    <span className="tabular-nums">{tpl.allowedSections.length} sections</span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {tpl.name}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {tpl.description}
                  </p>
                </div>

                {canSuperToggle && (
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleAddTemplate(tpl)}
                      className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        exists
                          ? 'border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                          : 'bg-[#3B5BDB] hover:bg-[#324FC4] text-white'
                      }`}
                    >
                      {exists ? 'Sync recommendations' : 'Add role'}
                    </button>
                    <button
                      type="button"
                      onClick={() => loadRoleIntoForm(tpl, false)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Customize
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Active Custom Roles List */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Active custom roles ({customRoles.length})
          </h3>
        </div>

        {customRoles.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No custom roles created yet. Create one above or click &ldquo;Add all recommended roles&rdquo; to provision standard campus specialist roles.
          </p>
        ) : (
          <div className="space-y-3">
            {customRoles.map((role) => (
              <article
                key={role.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                      {role.name}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-300">
                      Base: {ROLE_LABELS[role.baseRole]}
                    </span>
                    {role.requireTwoFactor && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                          2FA Recommended
                        </span>
                      </>
                    )}
                    {role.recommendationsApplied.length > 0 && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="text-[#3B5BDB] dark:text-[#7493FF] font-semibold">
                          {role.recommendationsApplied.length} safeguards active
                        </span>
                      </>
                    )}
                  </div>
                  {role.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">{role.description}</p>
                  )}
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Sections: {role.allowedSections.map((s) => sectionLabels[s] || s).join(' · ')}
                  </p>
                </div>

                {canSuperToggle && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => loadRoleIntoForm(role, true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveCustomRoles(
                          customRoles.filter((item) => item.id !== role.id),
                          `Removed custom role "${role.name}"`
                        )
                      }
                      aria-label={`Delete custom role ${role.name}`}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600 hover:border-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
