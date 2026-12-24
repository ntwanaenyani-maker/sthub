import React, { useMemo, useState } from 'react';
import {
  Building2,
  Plus,
  ArrowRightLeft,
  CheckCircle2,
  PauseCircle,
  MapPin,
  Lock,
  Sparkles,
  Check,
  Pencil,
  Palette,
} from 'lucide-react';
import type {
  BranchRecord,
  InvoiceRecord,
  NavSection,
  OnlineCourse,
  PlatformSettings,
  QrAttendanceRecord,
  RoleKey,
  SchoolOrganization,
  UserRecord,
} from '../types/steamhub';
import {
  canAdminManageMultiBranch,
  formatZar,
  getAllAvailableRegions,
  getBranchRegions,
  getSchoolActiveTier,
  isSuperAdmin,
  resolveUserBranchId,
} from '../utils/rbac';
import { sanitizeSubdomainSlug } from '../utils/freeTierFeatures';

interface BranchesViewProps {
  branches: BranchRecord[];
  activeSchool?: SchoolOrganization | null;
  siteConfig?: PlatformSettings;
  pricingEnabled?: boolean;
  includedBranches?: number;
  users: UserRecord[];
  invoices: InvoiceRecord[];
  attendanceLogs: QrAttendanceRecord[];
  onlineCourses: OnlineCourse[];
  selectedBranchId: string;
  effectiveRole: RoleKey;
  availableRegions?: string[];
  onNavigate?: (section: NavSection) => void;
  onSelectBranch: (branchId: string) => void;
  onCreateBranch: (payload: Omit<BranchRecord, 'id' | 'createdAt' | 'status'>) => void;
  onUpdateBranchRegions?: (branchId: string, regions: string[]) => void;
  onUpdateBranchBranding?: (
    branchId: string,
    branding: {
      brandLogoUrl?: string;
      accentColor?: string;
      contactEmail?: string;
      subdomainSlug?: string;
    }
  ) => void;
  onAddRegion?: (regionName: string) => void;
  onToggleBranchStatus: (branchId: string) => void;
  onAssignUserBranch: (userId: string, branchId: string) => void;
}

export const BranchesView: React.FC<BranchesViewProps> = ({
  branches,
  activeSchool,
  siteConfig,
  pricingEnabled = false,
  includedBranches = 1,
  users,
  invoices,
  attendanceLogs,
  onlineCourses,
  selectedBranchId,
  effectiveRole,
  availableRegions,
  onNavigate,
  onSelectBranch,
  onCreateBranch,
  onUpdateBranchRegions,
  onUpdateBranchBranding,
  onAddRegion,
  onToggleBranchStatus,
  onAssignUserBranch,
}) => {
  const canGlobalManage = isSuperAdmin(effectiveRole);
  const canMultiBranchManage = canAdminManageMultiBranch(effectiveRole, siteConfig, activeSchool);
  const activeTier = getSchoolActiveTier(siteConfig, activeSchool);
  const accessMode = siteConfig?.pricing?.multiBranchAdminAccess || 'tier_or_paid';
  const maxRegionsPerBranch = canGlobalManage
    ? 48
    : pricingEnabled && activeTier
    ? Math.max(1, activeTier.maxRegionsPerBranch + (activeSchool?.extraRegionsPurchased || 0))
    : 48;

  const regionChoices = useMemo(
    () => availableRegions && availableRegions.length > 0
      ? availableRegions
      : getAllAvailableRegions(siteConfig, branches),
    [availableRegions, siteConfig, branches]
  );

  const scopedBranches = useMemo(() => {
    if (canGlobalManage || !activeSchool) return branches;
    return branches.filter(
      (b) => b.schoolId === activeSchool.id || activeSchool.branchIds.includes(b.id)
    );
  }, [branches, activeSchool, canGlobalManage]);

  const effectiveIncludedBranches = activeTier?.includedBranches ?? includedBranches;
  const branchLimit = activeSchool
    ? effectiveIncludedBranches + activeSchool.extraBranchesPurchased
    : 99;
  const quotaReached =
    !canGlobalManage &&
    pricingEnabled &&
    activeSchool != null &&
    scopedBranches.length >= branchLimit;

  const canAddBranch = canGlobalManage || (canMultiBranchManage && !quotaReached);

  const [showCreate, setShowCreate] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [selectedRegions, setSelectedRegions] = useState<string[]>([regionChoices[0] || 'Gauteng North']);
  const [newRegionInput, setNewRegionInput] = useState('');
  const [regionFilter, setRegionFilter] = useState<string>('All Regions');
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [editingRegions, setEditingRegions] = useState<string[]>([]);
  const [brandingBranchId, setBrandingBranchId] = useState<string | null>(null);
  const [brandLogoInput, setBrandLogoInput] = useState('');
  const [brandAccentInput, setBrandAccentInput] = useState('#3B5BDB');
  const [brandEmailInput, setBrandEmailInput] = useState('');
  const [brandSubdomainInput, setBrandSubdomainInput] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [principalName, setPrincipalName] = useState('');

  const [staffAssignUserId, setStaffAssignUserId] = useState(
    users.find((u) => u.role === 'teacher' || u.role === 'admin')?.id || users[0]?.id || ''
  );
  const [staffAssignBranchId, setStaffAssignBranchId] = useState(
    scopedBranches[0]?.id || branches[0]?.id || ''
  );

  const filteredBranches = useMemo(() => {
    if (regionFilter === 'All Regions') return scopedBranches;
    return scopedBranches.filter((b) => getBranchRegions(b).includes(regionFilter));
  }, [scopedBranches, regionFilter]);

  const branchMetrics = useMemo(() => {
    return filteredBranches.map((b) => {
      const bUsers = users.filter((u) => resolveUserBranchId(u) === b.id);
      const learners = bUsers.filter((u) => u.role === 'learner').length;
      const staff = bUsers.filter((u) =>
        ['admin', 'regional_manager', 'teacher', 'billing_officer'].includes(u.role)
      ).length;
      const bInvoices = invoices.filter((i) => (i.branchId || 'br-gn') === b.id);
      const collected = bInvoices
        .filter((i) => i.status === 'paid')
        .reduce((s, i) => s + i.amountZar, 0);
      const pending = bInvoices
        .filter((i) => i.status !== 'paid')
        .reduce((s, i) => s + i.amountZar, 0);
      const attendanceCount = attendanceLogs.filter((a) => a.branchId === b.id).length;
      const courseEnrollments = onlineCourses.reduce(
        (acc, c) => acc + c.enrollments.filter((e) => e.branchId === b.id).length,
        0
      );
      return {
        branch: b,
        branchRegions: getBranchRegions(b),
        learners,
        staff,
        collected,
        pending,
        attendanceCount,
        courseEnrollments,
      };
    });
  }, [filteredBranches, users, invoices, attendanceLogs, onlineCourses]);

  const headOfficeTotals = useMemo(() => {
    const activeBranches = scopedBranches.filter((b) => b.status === 'active').length;
    const totalStudents = users.filter((u) => u.role === 'learner').length;
    const totalCollected = invoices
      .filter((i) => i.status === 'paid')
      .reduce((s, i) => s + i.amountZar, 0);
    const totalOutstanding = invoices
      .filter((i) => i.status !== 'paid')
      .reduce((s, i) => s + i.amountZar, 0);
    const distinctRegions = new Set(scopedBranches.flatMap((b) => getBranchRegions(b))).size;
    return { activeBranches, totalStudents, totalCollected, totalOutstanding, distinctRegions };
  }, [scopedBranches, users, invoices]);

  const toggleRegionSelection = (reg: string, list: string[], setter: (next: string[]) => void) => {
    if (list.includes(reg)) {
      if (list.length <= 1) return; // keep at least 1 region
      setter(list.filter((r) => r !== reg));
    } else {
      if (list.length >= maxRegionsPerBranch) return;
      setter([...list, reg]);
    }
  };

  const handleAddNewRegion = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newRegionInput.trim();
    if (!cleaned || cleaned === 'All Regions') return;
    onAddRegion?.(cleaned);
    if (showCreate && !selectedRegions.includes(cleaned) && selectedRegions.length < maxRegionsPerBranch) {
      setSelectedRegions((prev) => [...prev, cleaned]);
    }
    if (editingBranchId && !editingRegions.includes(cleaned) && editingRegions.length < maxRegionsPerBranch) {
      setEditingRegions((prev) => [...prev, cleaned]);
    }
    setNewRegionInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !city.trim() || !canAddBranch) return;
    const regionsToSave = selectedRegions.length > 0 ? selectedRegions : [regionChoices[0] || 'Gauteng North'];
    onCreateBranch({
      ...(activeSchool ? { schoolId: activeSchool.id } : {}),
      code: code.trim().toUpperCase() || `SH-${Math.floor(10 + Math.random() * 89)}`,
      name: name.trim(),
      region: regionsToSave[0],
      regions: regionsToSave,
      city: city.trim(),
      address: address.trim() || `${city.trim()} Innovation Campus`,
      phone: phone.trim() || '+27 10 500 2000',
      principalName: principalName.trim() || 'Campus Director',
    });
    setCode('');
    setName('');
    setCity('');
    setAddress('');
    setPhone('');
    setPrincipalName('');
    setSelectedRegions([regionChoices[0] || 'Gauteng North']);
    setShowCreate(false);
  };

  const staffUsers = users.filter((u) => u.role !== 'learner' && u.role !== 'parent');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Multi-Branch &amp; Multi-Region Console · {branches.length} campuses · {regionChoices.length} regions
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Branches &amp; regions
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Add regions dynamically, assign multiple regions to any branch campus, and control multi-branch admin access by pricing tier.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canMultiBranchManage && selectedBranchId !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectBranch('all')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Consolidated Head Office View
            </button>
          )}
          {canMultiBranchManage ? (
            <button
              type="button"
              disabled={quotaReached}
              onClick={() => setShowCreate((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {quotaReached ? `Branch quota full (${scopedBranches.length}/${branchLimit})` : 'Add branch'}
            </button>
          ) : (
            onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('school_portal')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                Upgrade tier to add branches
              </button>
            )
          )}
        </div>
      </div>

      {/* Admin Multi-Branch & Multi-Region Tier Policy Notice */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {canMultiBranchManage ? (
            <Sparkles className="w-4 h-4 text-[#3B5BDB] dark:text-[#7493FF] shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div className="text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              Admin Delegation Policy:{' '}
            </span>
            {accessMode === 'super_admin_only'
              ? 'Restricted to Super Administrators only. Other school admins operate single-branch.'
              : accessMode === 'all_admins'
              ? 'Unlocked for all school administrators (multi-branch & multi-region enabled globally).'
              : `Tier & Paid-Plan Gated — Active Tier: ${activeTier?.name || 'Standard'} (up to ${maxRegionsPerBranch >= 48 ? 'Unlimited' : maxRegionsPerBranch} region(s)/branch).`}
          </div>
        </div>
        {canGlobalManage && onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="text-xs font-semibold text-[#3B5BDB] dark:text-[#7493FF] hover:underline cursor-pointer"
          >
            Configure Tier &amp; Price Rules in Settings
          </button>
        )}
      </div>

      {/* Head Office Consolidated KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Active campuses</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {headOfficeTotals.activeBranches} / {scopedBranches.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Covering {headOfficeTotals.distinctRegions} regions
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Consolidated learners</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {headOfficeTotals.totalStudents}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Across all active regions</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Combined revenue</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatZar(headOfficeTotals.totalCollected)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Head-office rollup</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Outstanding fees</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
            {formatZar(headOfficeTotals.totalOutstanding)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Pending + overdue</div>
        </div>
      </div>

      {/* Regions Directory & Dynamic Region Adder */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              Active Regions Directory ({regionChoices.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Filter branches by region or add new operational regions that branches can serve simultaneously.
            </p>
          </div>
          {canMultiBranchManage && onAddRegion && (
            <form onSubmit={handleAddNewRegion} className="flex items-center gap-2">
              <input
                value={newRegionInput}
                onChange={(e) => setNewRegionInput(e.target.value)}
                placeholder="New region (e.g. Eastern Cape)"
                aria-label="New region name"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add region
              </button>
            </form>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setRegionFilter('All Regions')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
              regionFilter === 'All Regions'
                ? 'border-[#3B5BDB] bg-[#3B5BDB] text-white'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            All Regions ({scopedBranches.length})
          </button>
          {regionChoices.map((reg) => {
            const count = scopedBranches.filter((b) => getBranchRegions(b).includes(reg)).length;
            return (
              <button
                key={reg}
                type="button"
                onClick={() => setRegionFilter(reg)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  regionFilter === reg
                    ? 'border-[#3B5BDB] bg-[#3B5BDB] text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {reg} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {/* Add Branch Form */}
      {canAddBranch && showCreate && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4"
        >
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="br-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Campus / Branch name
              </label>
              <input
                id="br-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sandton Multi-Region Hub"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="br-code" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Branch code
              </label>
              <input
                id="br-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="GN-02"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="br-city" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                City
              </label>
              <input
                id="br-city"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Johannesburg"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="br-head" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Principal / Campus head
              </label>
              <input
                id="br-head"
                value={principalName}
                onChange={(e) => setPrincipalName(e.target.value)}
                placeholder="Nomsa Khumalo"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="br-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Contact phone
              </label>
              <input
                id="br-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+27 11 450 8820"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="br-address" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Campus address
              </label>
              <input
                id="br-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="14 Innovation Way"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Assign served regions ({selectedRegions.length}
                {maxRegionsPerBranch < 48 ? ` / ${maxRegionsPerBranch} max on tier` : ''} selected)
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Select one or multiple regions linked to this branch
              </span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {regionChoices.map((reg) => {
                const checked = selectedRegions.includes(reg);
                const disabled = !checked && selectedRegions.length >= maxRegionsPerBranch;
                return (
                  <label
                    key={reg}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                      checked
                        ? 'border-[#3B5BDB] bg-blue-50/50 dark:bg-blue-950/30 text-slate-900 dark:text-slate-100'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggleRegionSelection(reg, selectedRegions, setSelectedRegions)}
                      className="w-3.5 h-3.5 accent-[#3B5BDB]"
                    />
                    <span className="truncate">{reg}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white cursor-pointer"
            >
              Register branch
            </button>
          </div>
        </form>
      )}

      {/* Branch Operations & Head-Office Comparison Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Branch operations &amp; financial rollup
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch active workspace scope instantly, assign multiple regions per branch, and monitor branch performance.
            </p>
          </div>
        </div>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-3">Branch &amp; Regions</th>
              <th className="py-3 px-3">Lead &amp; Location</th>
              <th className="py-3 px-2.5 text-right">Learners</th>
              <th className="py-3 px-2.5 text-right">Staff</th>
              <th className="py-3 px-2.5 text-right">Collected</th>
              <th className="py-3 px-2.5 text-right">Pending</th>
              <th className="py-3 px-2.5 text-right">Scans</th>
              <th className="py-3 px-2.5">Status</th>
              {canMultiBranchManage && <th className="py-3 px-3 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {branchMetrics.map(({ branch, branchRegions, learners, staff, collected, pending, attendanceCount, courseEnrollments }) => {
              const isCurrent = selectedBranchId === branch.id;
              const isEditingReg = editingBranchId === branch.id;
              const isEditingBrand = brandingBranchId === branch.id;
              const normalizedSlug = branch.subdomainSlug
                ? sanitizeSubdomainSlug(branch.subdomainSlug)
                : '';
              return (
                <React.Fragment key={branch.id}>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3">
                      <div className="flex items-start gap-2">
                        {branch.accentColor ? (
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 mt-0.5 border border-slate-200 dark:border-slate-700"
                            style={{ backgroundColor: branch.accentColor }}
                            title={`Accent color: ${branch.accentColor}`}
                            aria-hidden="true"
                          />
                        ) : (
                          <Building2 className="w-4 h-4 text-[#3B5BDB] dark:text-[#6384FF] shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                            {branch.name}
                            {isCurrent && (
                              <span className="ml-1.5 text-[11px] font-semibold text-[#3B5BDB] dark:text-[#7493FF]">
                                · Selected
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {branch.code} · {branchRegions.join(', ')}
                          </div>
                          {normalizedSlug && (
                            <div className="font-mono text-[11px] text-[#3B5BDB] dark:text-[#7493FF] mt-0.5">
                              {normalizedSlug}.steamhub.edu
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{branch.principalName}</div>
                      <div className="whitespace-nowrap">{branch.city}</div>
                    </td>
                    <td className="py-3 px-2.5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {learners}
                    </td>
                    <td className="py-3 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {staff}
                    </td>
                    <td className="py-3 px-2.5 text-right font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {formatZar(collected)}
                    </td>
                    <td className="py-3 px-2.5 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400 whitespace-nowrap">
                      {formatZar(pending)}
                    </td>
                    <td className="py-3 px-2.5 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {attendanceCount}/{courseEnrollments}
                    </td>
                    <td className="py-3 px-2.5 text-xs font-semibold whitespace-nowrap">
                      <span className={branch.status === 'active' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}>
                        {branch.status === 'active' ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    {canMultiBranchManage && (
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-x-2.5 gap-y-1 max-w-[190px]">
                          {onUpdateBranchRegions && (
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditingReg) {
                                  setEditingBranchId(null);
                                } else {
                                  setBrandingBranchId(null);
                                  setEditingBranchId(branch.id);
                                  setEditingRegions(branchRegions);
                                }
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:underline cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" aria-hidden="true" />
                              Regions
                            </button>
                          )}
                          {onUpdateBranchBranding && (
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditingBrand) {
                                  setBrandingBranchId(null);
                                } else {
                                  setEditingBranchId(null);
                                  setBrandingBranchId(branch.id);
                                  setBrandLogoInput(branch.brandLogoUrl || '');
                                  setBrandAccentInput(branch.accentColor || '#3B5BDB');
                                  setBrandEmailInput(branch.contactEmail || '');
                                  setBrandSubdomainInput(branch.subdomainSlug || '');
                                }
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:underline cursor-pointer"
                            >
                              <Palette className="w-3 h-3" aria-hidden="true" />
                              Branding
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectBranch(isCurrent ? 'all' : branch.id)}
                            className="text-xs font-semibold text-[#3B5BDB] dark:text-[#7493FF] hover:underline cursor-pointer"
                          >
                            {isCurrent ? 'Show All' : 'Scope'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleBranchStatus(branch.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                          >
                            {branch.status === 'active' ? (
                              <>
                                <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                Pause
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Activate
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                  {isEditingReg && onUpdateBranchRegions && (
                    <tr className="bg-slate-50/80 dark:bg-[#0F172A]/70">
                      <td colSpan={canMultiBranchManage ? 9 : 8} className="px-5 py-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            Assigned Regions for {branch.name} ({editingRegions.length}
                            {maxRegionsPerBranch < 48 ? ` / ${maxRegionsPerBranch} max on tier` : ''} selected)
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingBranchId(null)}
                              className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateBranchRegions(branch.id, editingRegions);
                                setEditingBranchId(null);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#3B5BDB] hover:bg-[#324FC4] text-white text-xs font-semibold cursor-pointer"
                            >
                              <Check className="w-3 h-3" aria-hidden="true" />
                              Save regions
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {regionChoices.map((reg) => {
                            const checked = editingRegions.includes(reg);
                            const disabled = !checked && editingRegions.length >= maxRegionsPerBranch;
                            return (
                              <label
                                key={reg}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                                  checked
                                    ? 'border-[#3B5BDB] bg-blue-50 dark:bg-blue-950/40 text-slate-900 dark:text-slate-100'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                                } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={disabled}
                                  onChange={() =>
                                    toggleRegionSelection(reg, editingRegions, setEditingRegions)
                                  }
                                  className="w-3.5 h-3.5 accent-[#3B5BDB]"
                                />
                                {reg}
                              </label>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  )}
                  {isEditingBrand && onUpdateBranchBranding && (
                    <tr className="bg-slate-50/80 dark:bg-[#0F172A]/70">
                      <td colSpan={canMultiBranchManage ? 9 : 8} className="px-5 py-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              Branch Branding &amp; Subdomain for {branch.name}
                            </span>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Customize campus identity, contact email, and DNS-safe subdomain preview.
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setBrandingBranchId(null)}
                              className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateBranchBranding(branch.id, {
                                  brandLogoUrl: brandLogoInput.trim() || undefined,
                                  accentColor: brandAccentInput || '#3B5BDB',
                                  contactEmail: brandEmailInput.trim() || undefined,
                                  subdomainSlug: sanitizeSubdomainSlug(brandSubdomainInput) || undefined,
                                });
                                setBrandingBranchId(null);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#3B5BDB] hover:bg-[#324FC4] text-white text-xs font-semibold cursor-pointer"
                            >
                              <Check className="w-3 h-3" aria-hidden="true" />
                              Save branding
                            </button>
                          </div>
                        </div>
                        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div>
                            <label
                              htmlFor={`brand-accent-${branch.id}`}
                              className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1"
                            >
                              Accent color
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                id={`brand-accent-${branch.id}`}
                                type="color"
                                value={brandAccentInput}
                                onChange={(e) => setBrandAccentInput(e.target.value)}
                                className="h-8 w-10 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer"
                              />
                              <input
                                type="text"
                                aria-label="Accent color hex"
                                value={brandAccentInput}
                                onChange={(e) => setBrandAccentInput(e.target.value)}
                                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                              />
                            </div>
                          </div>
                          <div>
                            <label
                              htmlFor={`brand-slug-${branch.id}`}
                              className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1"
                            >
                              Subdomain slug
                            </label>
                            <input
                              id={`brand-slug-${branch.id}`}
                              type="text"
                              value={brandSubdomainInput}
                              onChange={(e) => setBrandSubdomainInput(sanitizeSubdomainSlug(e.target.value))}
                              placeholder="pretoria-north"
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                            />
                            <div className="mt-1 text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                              Preview: {sanitizeSubdomainSlug(brandSubdomainInput) || 'campus'}.steamhub.edu
                            </div>
                          </div>
                          <div>
                            <label
                              htmlFor={`brand-email-${branch.id}`}
                              className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1"
                            >
                              Branch contact email
                            </label>
                            <input
                              id={`brand-email-${branch.id}`}
                              type="email"
                              value={brandEmailInput}
                              onChange={(e) => setBrandEmailInput(e.target.value)}
                              placeholder="campus@steamhub.edu"
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`brand-logo-${branch.id}`}
                              className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1"
                            >
                              Brand logo URL
                            </label>
                            <input
                              id={`brand-logo-${branch.id}`}
                              type="url"
                              value={brandLogoInput}
                              onChange={(e) => setBrandLogoInput(e.target.value)}
                              placeholder="https://..."
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* Branch-Specific Staff Assignment */}
      {canMultiBranchManage && staffUsers.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Branch-specific staff &amp; admin assignment
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Assign staff members and branch admins to their designated campus and primary region.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label htmlFor="assign-staff" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Staff or admin member
              </label>
              <select
                id="assign-staff"
                value={staffAssignUserId}
                onChange={(e) => setStaffAssignUserId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {staffUsers.map((u) => {
                  const curBranch = branches.find((b) => b.id === resolveUserBranchId(u));
                  return (
                    <option key={u.id} value={u.id}>
                      {u.displayName} ({u.role}) — {curBranch?.name || u.region}
                    </option>
                  );
                })}
              </select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label htmlFor="assign-branch" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Designated campus
              </label>
              <select
                id="assign-branch"
                value={staffAssignBranchId}
                onChange={(e) => setStaffAssignBranchId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                if (staffAssignUserId && staffAssignBranchId) {
                  onAssignUserBranch(staffAssignUserId, staffAssignBranchId);
                }
              }}
              className="rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Assign branch access
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
