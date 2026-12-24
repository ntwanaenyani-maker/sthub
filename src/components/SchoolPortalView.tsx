import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  CreditCard,
  ExternalLink,
  Globe,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  AddonConfig,
  BranchRecord,
  HomePageTheme,
  NavSection,
  PlatformSettings,
  RegionName,
  RoleKey,
  SchoolCustomHomePage,
  SchoolOrganization,
  UserRecord,
} from '../types/steamhub';
import { HOME_THEME_EDITORIAL_IMAGE, HOME_THEME_MIDNIGHT_IMAGE } from '../data/defaultSiteConfig';
import { formatZar, getAllAvailableRegions, getBranchRegions, getSchoolActiveTier, isSafeActionTarget, isSuperAdmin } from '../utils/rbac';

interface SchoolPortalViewProps {
  schools: SchoolOrganization[];
  activeSchool: SchoolOrganization | null;
  branches: BranchRecord[];
  users: UserRecord[];
  siteConfig: PlatformSettings;
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  onNavigate: (section: NavSection) => void;
  onUpgradeSchool: (payload: {
    schoolId: string;
    addAddonIds: string[];
    addExtraBranches: number;
    billingCycle?: 'monthly' | 'annual';
    pricingTierId?: string;
    allowMultiBranchAdminOverride?: boolean;
  }) => Promise<void> | void;
  onUpdateWebsite: (payload: {
    schoolId: string;
    websiteMode: 'built_in_homepage' | 'external_link';
    externalWebsiteUrl?: string;
    customHomePage?: SchoolCustomHomePage;
  }) => Promise<void> | void;
  onCreateSchoolBranch: (payload: {
    schoolId: string;
    name: string;
    code: string;
    region: Exclude<RegionName, 'All Regions'>;
    regions?: string[];
    city: string;
    principalName: string;
    phone: string;
  }) => Promise<void> | void;
  onToggleSchoolSubscriptionStatus?: (schoolId: string) => void;
  onApproveOfflineSchool?: (schoolId: string) => void;
}

export const SchoolPortalView: React.FC<SchoolPortalViewProps> = ({
  schools,
  activeSchool,
  branches,
  users,
  siteConfig,
  activeUser,
  effectiveRole,
  onNavigate,
  onUpgradeSchool,
  onUpdateWebsite,
  onCreateSchoolBranch,
  onToggleSchoolSubscriptionStatus,
  onApproveOfflineSchool,
}) => {
  const superAdminMode = isSuperAdmin(effectiveRole);
  const pricing = siteConfig.pricing;

  const [managedSchoolId, setManagedSchoolId] = useState<string>(
    activeSchool?.id || schools[0]?.id || ''
  );

  const selectedSchool = useMemo(
    () =>
      superAdminMode
        ? schools.find((s) => s.id === managedSchoolId) || activeSchool || schools[0] || null
        : activeSchool || schools.find((s) => s.ownerUserId === activeUser.id) || schools[0] || null,
    [superAdminMode, schools, managedSchoolId, activeSchool, activeUser.id]
  );

  // Addon & Branch Upgrade Basket
  const [selectedUpgradeIds, setSelectedUpgradeIds] = useState<string[]>([]);
  const [extraBranchQty, setExtraBranchQty] = useState(0);
  const [upgradeBusy, setUpgradeBusy] = useState(false);

  // Website & Homepage Setup State
  const [websiteMode, setWebsiteMode] = useState<'built_in_homepage' | 'external_link'>(
    selectedSchool?.websiteMode || 'built_in_homepage'
  );
  const [externalUrl, setExternalUrl] = useState(selectedSchool?.externalWebsiteUrl || 'https://');
  const [hpTheme, setHpTheme] = useState<HomePageTheme>(
    selectedSchool?.customHomePage?.theme || siteConfig.homePage.theme
  );
  const [hpEyebrow, setHpEyebrow] = useState(
    selectedSchool?.customHomePage?.eyebrow || `${selectedSchool?.name || 'School'} · Portal`
  );
  const [hpHeadline, setHpHeadline] = useState(
    selectedSchool?.customHomePage?.headline || `Welcome to ${selectedSchool?.name || 'Our School'}`
  );
  const [hpSubheadline, setHpSubheadline] = useState(
    selectedSchool?.customHomePage?.subheadline ||
      'Connected classrooms, attendance, courses, and family portal powered by SteamHub.'
  );
  const [hpCta, setHpCta] = useState(
    selectedSchool?.customHomePage?.primaryCtaLabel || 'Open Courses'
  );
  const [hpFooter, setHpFooter] = useState(
    selectedSchool?.customHomePage?.footerNote || `${selectedSchool?.name || 'School'} · Official Portal`
  );
  const [websiteStatus, setWebsiteStatus] = useState<string | null>(null);

  // Branch Creation Form
  const [brName, setBrName] = useState('');
  const [brCode, setBrCode] = useState('');
  const [brCity, setBrCity] = useState('');
  const [brRegion, setBrRegion] = useState<Exclude<RegionName, 'All Regions'>>(
    selectedSchool?.region || 'Gauteng North'
  );
  const [brPrincipal, setBrPrincipal] = useState(selectedSchool?.ownerName || '');
  const [brPhone, setBrPhone] = useState(selectedSchool?.phone || '');
  const [branchNotice, setBranchNotice] = useState<string | null>(null);

  const syncFormToSchool = (sch: SchoolOrganization) => {
    setManagedSchoolId(sch.id);
    setWebsiteMode(sch.websiteMode);
    setExternalUrl(sch.externalWebsiteUrl || 'https://');
    setHpTheme(sch.customHomePage?.theme || siteConfig.homePage.theme);
    setHpEyebrow(sch.customHomePage?.eyebrow || `${sch.name} · Portal`);
    setHpHeadline(sch.customHomePage?.headline || `Welcome to ${sch.name}`);
    setHpSubheadline(
      sch.customHomePage?.subheadline ||
        'Connected classrooms, attendance, courses, and family portal powered by SteamHub.'
    );
    setHpCta(sch.customHomePage?.primaryCtaLabel || 'Open Courses');
    setHpFooter(sch.customHomePage?.footerNote || `${sch.name} · Official Portal`);
    setSelectedUpgradeIds([]);
    setExtraBranchQty(0);
    setWebsiteStatus(null);
    setBranchNotice(null);
  };

  if (!selectedSchool) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">My School Portal</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          No institution profile is linked to this account yet.
        </p>
      </div>
    );
  }

  const schoolBranches = branches.filter(
    (b) => b.schoolId === selectedSchool.id || selectedSchool.branchIds.includes(b.id)
  );
  const availableRegions = getAllAvailableRegions(siteConfig, branches);
  const activeTier = getSchoolActiveTier(siteConfig, selectedSchool);
  const maxBranchSlots = (activeTier?.includedBranches ?? pricing.includedBranches) + selectedSchool.extraBranchesPurchased;
  const canAddBranchSlot =
    superAdminMode || !pricing.enabled || schoolBranches.length < maxBranchSlots;

  const isAnnual = selectedSchool.billingCycle === 'annual';
  const addonRate = (a: AddonConfig) =>
    isAnnual ? Number(a.priceAnnualZar ?? 0) : Number(a.priceMonthlyZar ?? 0);
  const branchRate = isAnnual ? pricing.perBranchPriceAnnualZar : pricing.perBranchPriceMonthlyZar;

  const globallyEnabledAddons = siteConfig.addons.filter((a) => a.enabled);
  const unlockedAddons = globallyEnabledAddons.filter(
    (a) =>
      !pricing.enabled ||
      selectedSchool.paidAddonIds.includes(a.id) ||
      addonRate(a) <= 0
  );
  const availableToUpgrade = globallyEnabledAddons.filter(
    (a) =>
      pricing.enabled &&
      !selectedSchool.paidAddonIds.includes(a.id) &&
      addonRate(a) > 0
  );

  const checkoutAddonsTotal = selectedUpgradeIds.reduce((sum, id) => {
    const found = globallyEnabledAddons.find((a) => a.id === id);
    return sum + (found ? addonRate(found) : 0);
  }, 0);
  const checkoutBranchesTotal = pricing.enabled ? extraBranchQty * branchRate : 0;
  const checkoutGrandTotal = checkoutAddonsTotal + checkoutBranchesTotal;

  const totalPlatformMrr = schools.reduce(
    (sum, s) => sum + (s.lastPaymentAmountZar || 0),
    0
  );

  const handleCheckoutUpgrade = async () => {
    if (selectedUpgradeIds.length === 0 && extraBranchQty === 0) return;
    setUpgradeBusy(true);
    try {
      await onUpgradeSchool({
        schoolId: selectedSchool.id,
        addAddonIds: selectedUpgradeIds,
        addExtraBranches: extraBranchQty,
      });
      setSelectedUpgradeIds([]);
      setExtraBranchQty(0);
    } finally {
      setUpgradeBusy(false);
    }
  };

  const handleSaveWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    setWebsiteStatus(null);
    if (websiteMode === 'external_link' && !isSafeActionTarget(externalUrl)) {
      setWebsiteStatus('Enter a valid public HTTPS URL (e.g. https://yourschool.org).');
      return;
    }
    await onUpdateWebsite({
      schoolId: selectedSchool.id,
      websiteMode,
      externalWebsiteUrl: websiteMode === 'external_link' ? externalUrl.trim() : undefined,
      customHomePage: {
        theme: hpTheme,
        eyebrow: hpEyebrow.trim() || `${selectedSchool.name} · Portal`,
        headline: hpHeadline.trim() || `Welcome to ${selectedSchool.name}`,
        subheadline: hpSubheadline.trim(),
        primaryCtaLabel: hpCta.trim() || 'Open Courses',
        heroImageUrl:
          hpTheme === 'midnight' ? HOME_THEME_MIDNIGHT_IMAGE : HOME_THEME_EDITORIAL_IMAGE,
        footerNote: hpFooter.trim() || selectedSchool.name,
      },
    });
    setWebsiteStatus('School home page & website settings updated.');
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setBranchNotice(null);
    if (!canAddBranchSlot) {
      setBranchNotice(
        `You have reached ${schoolBranches.length}/${maxBranchSlots} campuses. Add an extra branch slot below first.`
      );
      return;
    }
    if (!brName.trim() || !brCity.trim()) return;
    await onCreateSchoolBranch({
      schoolId: selectedSchool.id,
      name: brName.trim(),
      code:
        brCode.trim().toUpperCase() ||
        `${selectedSchool.code.split('-')[0]}-${schoolBranches.length + 1}`,
      region: brRegion,
      city: brCity.trim(),
      principalName: brPrincipal.trim() || selectedSchool.ownerName,
      phone: brPhone.trim() || selectedSchool.phone,
    });
    setBrName('');
    setBrCode('');
    setBrCity('');
    setBranchNotice('Branch campus added to your school.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {superAdminMode
              ? `Multi-Institution SaaS Directory · ${schools.length} registered school accounts`
              : `${selectedSchool.schoolType} · ${selectedSchool.code}`}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {superAdminMode ? 'Schools, subscriptions & campuses' : selectedSchool.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {superAdminMode
              ? 'Monitor registered institutions, manage optional system pricing, inspect paid features, and review linked websites.'
              : 'Manage your paid Smart School features, add branch campuses, and configure your built-in Home Page or linked website.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {superAdminMode && (
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
              Configure System Pricing
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            Preview School Home Page
          </button>
        </div>
      </div>

      {/* Super Admin Institution Directory */}
      {superAdminMode && (
        <section className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Registered schools</div>
              <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {schools.length}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Self-signup {pricing.allowSchoolSelfSignup ? 'open' : 'paused'}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Pricing mode</div>
              <div className="mt-2 text-lg font-bold text-slate-900 dark:text-slate-100">
                {pricing.enabled ? 'Optional SaaS Paid' : 'Free Open Access'}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Base {formatZar(pricing.baseSystemPriceMonthlyZar)}/mo</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Combined campuses</div>
              <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {branches.length}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Across all schools</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Recorded SaaS receipts</div>
              <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatZar(totalPlatformMrr)}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{pricing.paymentGatewayLabel}</div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">School / Institution</th>
                  <th className="py-3 px-4">Owner Admin</th>
                  <th className="py-3 px-4 text-right">Branches</th>
                  <th className="py-3 px-4 text-right">Paid Addons</th>
                  <th className="py-3 px-4 text-right">Last Payment</th>
                  <th className="py-3 px-4">Website</th>
                  <th className="py-3 px-4 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {schools.map((sch) => {
                  const isSel = sch.id === selectedSchool.id;
                  const brCount = branches.filter(
                    (b) => b.schoolId === sch.id || sch.branchIds.includes(b.id)
                  ).length;
                  return (
                    <tr key={sch.id} className={isSel ? 'bg-blue-50/50 dark:bg-blue-950/20' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'}>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{sch.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{sch.schoolType} · {sch.city}, {sch.region}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                        <div className="font-medium">{sch.ownerName}</div>
                        <div className="text-slate-500 dark:text-slate-400">{sch.ownerEmail}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-800 dark:text-slate-200">
                        {brCount} / {pricing.includedBranches + sch.extraBranchesPurchased}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-800 dark:text-slate-200">
                        {sch.paidAddonIds.length}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                        <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {sch.subscriptionStatus === 'trial'
                            ? 'R0 · Free Trial'
                            : `${formatZar(sch.lastPaymentAmountZar)} · ${sch.billingCycle}`}
                        </div>
                        {sch.subscriptionStatus === 'pending_payment' && (
                          <div className="mt-0.5 text-[10px] font-sans font-semibold text-amber-700 dark:text-amber-300">
                            Pending ({sch.paymentMethod === 'offline_cash' ? 'Cash' : 'EFT'}) · Ref {sch.lastPaymentRef || '—'}
                          </div>
                        )}
                        {sch.subscriptionStatus === 'trial' && sch.trialEndsAt && (
                          <div className="mt-0.5 text-[10px] font-sans text-emerald-700 dark:text-emerald-300">
                            Ends {new Date(sch.trialEndsAt).toLocaleDateString()}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                        {sch.websiteMode === 'external_link' && sch.externalWebsiteUrl ? (
                          <a
                            href={sch.externalWebsiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#3B5BDB] dark:text-[#7493FF] hover:underline"
                          >
                            External Link <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span>Built-in Home Page</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                        <button
                          type="button"
                          onClick={() => syncFormToSchool(sch)}
                          className="text-xs font-semibold text-[#3B5BDB] dark:text-[#7493FF] hover:underline cursor-pointer"
                        >
                          {isSel ? 'Inspecting' : 'Inspect'}
                        </button>
                        {sch.subscriptionStatus === 'pending_payment' && onApproveOfflineSchool ? (
                          <button
                            type="button"
                            onClick={() => onApproveOfflineSchool(sch.id)}
                            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            Approve Payment
                          </button>
                        ) : onToggleSchoolSubscriptionStatus ? (
                          <button
                            type="button"
                            onClick={() => onToggleSchoolSubscriptionStatus(sch.id)}
                            className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                          >
                            {sch.subscriptionStatus === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Selected School KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Plan &amp; Tier</div>
          <div className="mt-2 text-lg font-bold capitalize text-emerald-600 dark:text-emerald-400">
            {activeTier?.name || selectedSchool.subscriptionStatus.replace('_', ' ')} ({selectedSchool.billingCycle})
          </div>
          <div className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
            Multi-branch admin: {activeTier?.allowMultiBranchAdmin || selectedSchool.allowMultiBranchAdminOverride ? 'Enabled' : 'Upgrade tier'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Branch quota</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {schoolBranches.length} / {pricing.enabled ? maxBranchSlots : '∞'}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {selectedSchool.extraBranchesPurchased} extra campus slots
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Active modules</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {unlockedAddons.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {availableToUpgrade.length} optional addons available
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">School users</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {users.filter((u) => !u.schoolId || u.schoolId === selectedSchool.id).length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {selectedSchool.websiteMode === 'external_link' ? 'External site linked' : 'Built-in Home Page'}
          </div>
        </div>
      </div>

      {/* Paid Features & Addon Upgrade Checkout */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Your school&rsquo;s enabled &amp; paid features
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {pricing.enabled
                ? 'Features shown below are active in your workspace. Select any locked addon or extra branch campus to unlock immediately.'
                : 'Optional pricing is currently turned off by Super Admin — all globally enabled modules are unlocked for your school.'}
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Billing cycle: <span className="capitalize">{selectedSchool.billingCycle}</span>
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {unlockedAddons.map((addon) => (
            <div
              key={addon.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F172A] p-3.5 flex items-start gap-2.5"
            >
              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{addon.name}</div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{addon.description}</div>
              </div>
            </div>
          ))}
        </div>

        {pricing.enabled && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
                Add extra modules or branch campus slots
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Gateway: {pricing.paymentGatewayLabel}
              </span>
            </div>

            {availableToUpgrade.length > 0 && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {availableToUpgrade.map((addon) => {
                  const picked = selectedUpgradeIds.includes(addon.id);
                  const price = addonRate(addon);
                  return (
                    <label
                      key={addon.id}
                      className={`rounded-xl border p-3.5 flex items-start gap-2.5 cursor-pointer transition-colors ${
                        picked
                          ? 'border-[#3B5BDB] bg-blue-50/40 dark:bg-blue-950/20'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={picked}
                        onChange={(e) =>
                          setSelectedUpgradeIds((prev) =>
                            e.target.checked
                              ? [...prev, addon.id]
                              : prev.filter((id) => id !== addon.id)
                          )
                        }
                        className="mt-0.5 w-4 h-4 accent-[#3B5BDB]"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {addon.name}
                          </span>
                          <span className="font-mono text-xs font-semibold tabular-nums text-[#3B5BDB] dark:text-[#7493FF] shrink-0">
                            {formatZar(price)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                          {addon.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A] p-4">
              <div className="flex items-center gap-3">
                <label htmlFor="sp-extra-branches" className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Add extra branch campus slots ({formatZar(branchRate)}/{isAnnual ? 'yr' : 'mo'} each):
                </label>
                <input
                  id="sp-extra-branches"
                  type="number"
                  min={0}
                  max={25}
                  value={extraBranchQty}
                  onChange={(e) => setExtraBranchQty(Math.max(0, Math.min(25, Number(e.target.value) || 0)))}
                  className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Instant upgrade total</div>
                  <div className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatZar(checkoutGrandTotal)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={upgradeBusy || (selectedUpgradeIds.length === 0 && extraBranchQty === 0)}
                  onClick={() => void handleCheckoutUpgrade()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                  {upgradeBusy ? 'Processing…' : 'Pay & Unlock Now'}
                </button>
              </div>
            </div>

            {(pricing.tiers?.length || 0) > 0 && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Switch Institution Pricing Tier (Multi-Branch &amp; Multi-Region Rights)
                  </h3>
                  {superAdminMode && (
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedSchool.allowMultiBranchAdminOverride)}
                        onChange={(e) =>
                          void onUpgradeSchool({
                            schoolId: selectedSchool.id,
                            addAddonIds: [],
                            addExtraBranches: 0,
                            allowMultiBranchAdminOverride: e.target.checked,
                          })
                        }
                        className="w-3.5 h-3.5 accent-[#3B5BDB]"
                      />
                      Super Admin override: Allow Multi-Branch for this school
                    </label>
                  )}
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  {pricing.tiers!.map((tier) => {
                    const isCurrentTier = activeTier?.id === tier.id;
                    const tierPrice = isAnnual ? tier.annualPriceZar : tier.monthlyPriceZar;
                    return (
                      <div
                        key={tier.id}
                        className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2 ${
                          isCurrentTier
                            ? 'border-[#3B5BDB] bg-blue-50/40 dark:bg-blue-950/20'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0F172A]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              {tier.name}
                            </span>
                            <span className="font-mono text-xs font-semibold text-[#3B5BDB] dark:text-[#7493FF]">
                              {formatZar(tierPrice)}/{isAnnual ? 'yr' : 'mo'}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            {tier.includedBranches} branches · up to {tier.maxRegionsPerBranch} region(s)/branch ·{' '}
                            {tier.allowMultiBranchAdmin ? 'Multi-Branch Admin included' : 'Single-Branch Admin'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={isCurrentTier}
                          onClick={() =>
                            void onUpgradeSchool({
                              schoolId: selectedSchool.id,
                              addAddonIds: tier.includedAddonIds,
                              addExtraBranches: 0,
                              pricingTierId: tier.id,
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 disabled:opacity-50 cursor-pointer"
                        >
                          {isCurrentTier ? 'Active Tier' : 'Switch to Tier'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* School Home Page vs Existing Website Linking */}
        <form
          onSubmit={handleSaveWebsite}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                School Home Page or Existing Website
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Build a branded portal Home Page here or link your school&rsquo;s existing website.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setWebsiteMode('built_in_homepage')}
              className={`py-2 rounded-md text-xs font-semibold cursor-pointer ${
                websiteMode === 'built_in_homepage'
                  ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Build SteamHub Home Page
            </button>
            <button
              type="button"
              onClick={() => setWebsiteMode('external_link')}
              className={`py-2 rounded-md text-xs font-semibold cursor-pointer ${
                websiteMode === 'external_link'
                  ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Link Existing School Website
            </button>
          </div>

          {websiteMode === 'external_link' ? (
            <div className="space-y-3">
              <div>
                <label htmlFor="sch-ext-url" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Existing school website URL (HTTPS)
                </label>
                <input
                  id="sch-ext-url"
                  type="url"
                  required
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://www.yourschool.org"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Linking an existing site displays an official campus website launcher across your school&rsquo;s Home Page and member headers.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sch-hp-theme" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Theme
                  </label>
                  <select
                    id="sch-hp-theme"
                    value={hpTheme}
                    onChange={(e) => setHpTheme(e.target.value as HomePageTheme)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="editorial">Editorial Studio Light</option>
                    <option value="midnight">Midnight Innovation Lab</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sch-hp-eyebrow" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Eyebrow badge
                  </label>
                  <input
                    id="sch-hp-eyebrow"
                    value={hpEyebrow}
                    onChange={(e) => setHpEyebrow(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="sch-hp-head" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  School headline
                </label>
                <input
                  id="sch-hp-head"
                  value={hpHeadline}
                  onChange={(e) => setHpHeadline(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="sch-hp-sub" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  id="sch-hp-sub"
                  rows={2}
                  value={hpSubheadline}
                  onChange={(e) => setHpSubheadline(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sch-hp-cta" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Primary button label
                  </label>
                  <input
                    id="sch-hp-cta"
                    value={hpCta}
                    onChange={(e) => setHpCta(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="sch-hp-foot" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Footer credit
                  </label>
                  <input
                    id="sch-hp-foot"
                    value={hpFooter}
                    onChange={(e) => setHpFooter(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          )}

          {websiteStatus && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{websiteStatus}</p>
          )}

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            Save website settings
          </button>
        </form>

        {/* Add Branch Schools */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                School branch campuses ({schoolBranches.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {pricing.enabled
                  ? `${schoolBranches.length} of ${maxBranchSlots} purchased branch slots used.`
                  : 'Add and manage campuses belonging to your institution.'}
              </p>
            </div>
            {!canAddBranchSlot && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                Quota full
              </span>
            )}
          </div>

          <div className="space-y-2 max-h-48 overflow-y-auto">
            {schoolBranches.map((br) => (
              <div
                key={br.id}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F172A] px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Building2 className="w-4 h-4 text-[#3B5BDB] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {br.name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {br.code} · {br.city} · {getBranchRegions(br).join(', ')}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                  {br.status === 'active' ? 'Active' : 'Paused'}
                </span>
              </div>
            ))}
          </div>

          <form onSubmit={handleCreateBranch} className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sp-br-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  New branch school name
                </label>
                <input
                  id="sp-br-name"
                  required
                  value={brName}
                  onChange={(e) => setBrName(e.target.value)}
                  placeholder="Northside Annex"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="sp-br-code" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Campus code
                </label>
                <input
                  id="sp-br-code"
                  value={brCode}
                  onChange={(e) => setBrCode(e.target.value)}
                  placeholder="BR-02"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="sp-br-city" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  City
                </label>
                <input
                  id="sp-br-city"
                  required
                  value={brCity}
                  onChange={(e) => setBrCity(e.target.value)}
                  placeholder="Midrand"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="sp-br-region" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Primary region
                </label>
                <select
                  id="sp-br-region"
                  value={brRegion}
                  onChange={(e) => setBrRegion(e.target.value as Exclude<RegionName, 'All Regions'>)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  {availableRegions.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
            </div>

            {branchNotice && (
              <p className="text-xs font-medium text-amber-700 dark:text-amber-300">{branchNotice}</p>
            )}

            <button
              type="submit"
              disabled={!canAddBranchSlot}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add branch school
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
