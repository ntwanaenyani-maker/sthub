import React, { useState } from 'react';
import {
  Cpu,
  Download,
  ExternalLink,
  Layers,
  Link2,
  Plus,
  RotateCcw,
  Save,
  Server,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  CustomModuleConfig,
  CustomNavLink,
  CustomRuntimeSetting,
  InfrastructureModuleConfig,
  InfrastructureModuleKind,
  InfrastructureSettings,
  PlatformSettings,
} from '../types/steamhub';
import { createDefaultSiteConfig } from '../data/defaultSiteConfig';
import { getAuthHeaders } from '../lib/authHeaders';
import { isSafeActionTarget } from '../utils/rbac';

interface SuperAdminInfrastructureTabProps {
  draft: PlatformSettings;
  setDraft: React.Dispatch<React.SetStateAction<PlatformSettings>>;
  hasServerAuth: boolean;
  onCommit: (next: PlatformSettings, auditLabel: string) => void;
  onOpenModule: (moduleId: string) => void;
}

const STARTER_CUSTOM_MODULES: Array<Omit<CustomModuleConfig, 'id' | 'updatedAt'>> = [
  {
    slug: 'tablet-device-checkout',
    name: 'Campus Tablet & Laptop Checkout',
    navLabel: 'Device Checkout',
    description:
      'Track shared classroom laptops, charging carts, serial numbers, and learner sign-outs per campus.',
    category: 'Infrastructure',
    moduleType: 'tracker',
    enabled: true,
    showInSidebar: true,
    allowedRoles: ['super_admin', 'admin', 'regional_manager', 'teacher'],
    kpis: [
      { label: 'Total Devices', value: '48', hint: 'Fleet inventory' },
      { label: 'Checked Out', value: '14', hint: 'Active cohorts' },
      { label: 'Healthy Battery', value: '98%', hint: 'Pre-lab inspection' },
      { label: 'Maintenance Queue', value: '1', hint: 'Audio jack check' },
    ],
    checklistItems: [
      { id: 'dev-chk-1', label: 'Confirm all tablets docked & charging at 16:00', completed: false, owner: 'Lab Lead' },
      { id: 'dev-chk-2', label: 'Clear guest browser profiles between sessions', completed: true, owner: 'Teacher' },
    ],
    fields: [
      { id: 'asset_tag', label: 'Asset Tag / Serial', type: 'text', required: true },
      { id: 'device_type', label: 'Device Type', type: 'select', required: true, options: ['Chromebook', 'iPad Lab', 'Windows Kit', 'Raspberry Pi'] },
      { id: 'assigned_to', label: 'Assigned Class / Staff', type: 'text', required: true },
      { id: 'units', label: 'Count', type: 'number', required: true },
    ],
    seedEntries: [
      {
        id: 'dev-ent-1',
        createdAt: new Date().toISOString(),
        status: 'Active',
        values: {
          'Asset Tag / Serial': 'CART-GN-04',
          'Device Type': 'Chromebook',
          'Assigned Class / Staff': 'Robotics 1 · Sipho Dlamini',
          Count: '12',
        },
      },
    ],
    quickActions: [{ label: 'Campus Forms', target: '#section:forms' }],
  },
  {
    slug: 'safety-lab-compliance',
    name: 'Campus Safety & Drill Compliance',
    navLabel: 'Safety & Drills',
    description:
      'Log fire drills, soldering station safety checks, first-aid kit expirations, and campus compliance inspections.',
    category: 'Security',
    moduleType: 'checklist',
    enabled: true,
    showInSidebar: true,
    allowedRoles: ['super_admin', 'admin', 'regional_manager'],
    kpis: [
      { label: 'Compliance Score', value: '98%', hint: 'Term 1 audit' },
      { label: 'Campuses Verified', value: '4/4', hint: 'All regions' },
      { label: 'First-Aid Kits', value: '12', hint: 'Inspected' },
      { label: 'Open Actions', value: '1', hint: 'Due this week' },
    ],
    checklistItems: [
      { id: 'saf-1', label: 'Inspect soldering ventilation filters in Maker Lab', completed: true, owner: 'Regional Mgr' },
      { id: 'saf-2', label: 'Verify emergency exit signs and muster roster', completed: false, owner: 'Campus Admin' },
    ],
    fields: [
      { id: 'inspection_area', label: 'Campus / Area', type: 'text', required: true },
      { id: 'category', label: 'Check Type', type: 'select', required: true, options: ['Fire Drill', 'Maker Lab', 'First Aid', 'Electrical'] },
      { id: 'inspector', label: 'Inspector', type: 'text', required: true },
      { id: 'check_date', label: 'Inspection Date', type: 'date', required: true },
    ],
    seedEntries: [
      {
        id: 'saf-ent-1',
        createdAt: new Date().toISOString(),
        status: 'Completed',
        values: {
          'Campus / Area': 'Gauteng North Maker Studio',
          'Check Type': 'Maker Lab',
          Inspector: 'Kagiso Radebe',
          'Inspection Date': new Date().toISOString().slice(0, 10),
        },
      },
    ],
    quickActions: [{ label: 'Audit Log', target: '#section:audit' }],
  },
];

export const SuperAdminInfrastructureTab: React.FC<SuperAdminInfrastructureTabProps> = ({
  draft,
  setDraft,
  hasServerAuth,
  onCommit,
  onOpenModule,
}) => {
  const defaultInfra = createDefaultSiteConfig().infrastructure!;
  const infra: InfrastructureSettings = draft.infrastructure || defaultInfra;
  const customModules = draft.customModules || [];

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // Add Infrastructure Module form
  const [infraModName, setInfraModName] = useState('');
  const [infraModKind, setInfraModKind] = useState<InfrastructureModuleKind>('domain_routing');
  const [infraModRegion, setInfraModRegion] = useState('All Regional Hubs');
  const [infraModDesc, setInfraModDesc] = useState('');

  // Add Custom Runtime Setting form
  const [settingKey, setSettingKey] = useState('');
  const [settingLabel, setSettingLabel] = useState('');
  const [settingValue, setSettingValue] = useState('');
  const [settingCat, setSettingCat] = useState<CustomRuntimeSetting['category']>('Infrastructure');

  // Add Custom Nav Link form
  const [navLabel, setNavLabel] = useState('');
  const [navTarget, setNavTarget] = useState('#section:hub');

  // Add Interactive Functionality Module form
  const [modName, setModName] = useState('');
  const [modNavLabel, setModNavLabel] = useState('');
  const [modCat, setModCat] = useState<CustomModuleConfig['category']>('Operations');
  const [modType, setModType] = useState<CustomModuleConfig['moduleType']>('tracker');
  const [modDesc, setModDesc] = useState('');
  const [modFieldLabels, setModFieldLabels] = useState('Title, Campus, Assigned Owner');
  const [modTaskLabels, setModTaskLabels] = useState('Verify weekly records, Sync campus report');

  const updateInfra = (patch: Partial<InfrastructureSettings>) => {
    setDraft((prev) => ({
      ...prev,
      infrastructure: { ...(prev.infrastructure || defaultInfra), ...patch },
    }));
  };

  const handleSaveInfra = () => {
    onCommit(
      { ...draft, infrastructure: infra },
      'Saved infrastructure runtime settings and feature flags'
    );
  };

  const handleExportSnapshot = async () => {
    setExportError(null);
    setExporting(true);
    try {
      let payload: unknown;
      if (hasServerAuth) {
        const headers = await getAuthHeaders();
        const resp = await fetch('/api/admin/infrastructure/export', {
          headers,
          credentials: 'same-origin',
        });
        if (!resp.ok) {
          const errData = await resp.json().catch(() => null);
          throw new Error(errData?.error || 'Unable to export server snapshot.');
        }
        payload = await resp.json();
      } else {
        payload = {
          exportedAt: new Date().toISOString(),
          environmentLabel: infra.environmentLabel,
          source: 'local-preview',
          siteConfig: draft,
        };
      }
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `steamhub-infrastructure-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Snapshot export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleAddInfraModule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!infraModName.trim()) return;
    const item: InfrastructureModuleConfig = {
      id: `infra-custom-${Date.now().toString(36)}`,
      name: infraModName.trim(),
      kind: infraModKind,
      regionScope: infraModRegion.trim() || 'All Regional Hubs',
      description: infraModDesc.trim() || 'Custom platform infrastructure service.',
      enabled: true,
      builtin: false,
      configNotes: 'Configured in Super Admin Infrastructure',
    };
    const nextInfra: InfrastructureSettings = {
      ...infra,
      infrastructureModules: [...infra.infrastructureModules, item],
    };
    onCommit(
      { ...draft, infrastructure: nextInfra },
      `Registered infrastructure module "${item.name}"`
    );
    setInfraModName('');
    setInfraModDesc('');
  };

  const handleAddRuntimeSetting = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedKey = settingKey
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, '_');
    if (!cleanedKey || !settingLabel.trim()) return;
    const item: CustomRuntimeSetting = {
      id: `cfg-${Date.now().toString(36)}`,
      key: cleanedKey,
      label: settingLabel.trim(),
      value: settingValue.trim() || 'enabled',
      category: settingCat,
    };
    onCommit(
      {
        ...draft,
        infrastructure: {
          ...infra,
          customSettings: [...infra.customSettings, item],
        },
      },
      `Added runtime setting ${item.key}`
    );
    setSettingKey('');
    setSettingLabel('');
    setSettingValue('');
  };

  const handleAddCustomNavLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!navLabel.trim() || !isSafeActionTarget(navTarget)) return;
    const item: CustomNavLink = {
      id: `nav-${Date.now().toString(36)}`,
      label: navLabel.trim().slice(0, 40),
      target: navTarget.trim(),
      allowedRoles: 'all',
    };
    onCommit(
      {
        ...draft,
        infrastructure: {
          ...infra,
          customNavLinks: [...infra.customNavLinks, item],
        },
      },
      `Pinned sidebar shortcut "${item.label}"`
    );
    setNavLabel('');
  };

  const handleCreateCustomModule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modName.trim()) return;
    const slug =
      modName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `mod-${Date.now().toString(36)}`;
    const fields = modFieldLabels
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6)
      .map((label, idx) => ({
        id: `fld-${idx + 1}`,
        label,
        type: 'text' as const,
        required: idx === 0,
      }));
    const checklistItems = modTaskLabels
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6)
      .map((label, idx) => ({
        id: `chk-${Date.now().toString(36)}-${idx}`,
        label,
        completed: false,
      }));

    const created: CustomModuleConfig = {
      id: `mod-${Date.now().toString(36)}`,
      slug,
      name: modName.trim(),
      navLabel: (modNavLabel.trim() || modName.trim()).slice(0, 32),
      description: modDesc.trim() || 'Interactive workspace module created by Super Administrator.',
      category: modCat,
      moduleType: modType,
      enabled: true,
      showInSidebar: true,
      allowedRoles: 'all',
      kpis: [
        { label: 'Active Records', value: '1', hint: 'Live workspace' },
        { label: 'Module Mode', value: modType.replace('_', ' '), hint: modCat },
      ],
      checklistItems,
      fields: fields.length > 0 ? fields : [{ id: 'fld-1', label: 'Item Name', type: 'text', required: true }],
      seedEntries: [
        {
          id: `ent-${Date.now().toString(36)}`,
          createdAt: new Date().toISOString(),
          status: 'Active',
          values: Object.fromEntries(
            (fields.length > 0 ? fields : [{ label: 'Item Name' }]).map((f, i) => [
              f.label,
              i === 0 ? `Initial ${modName.trim()} entry` : 'Active',
            ])
          ),
        },
      ],
      updatedAt: new Date().toISOString(),
    };

    onCommit(
      { ...draft, customModules: [...customModules, created] },
      `Created interactive functionality module "${created.name}"`
    );
    setModName('');
    setModNavLabel('');
    setModDesc('');
  };

  const handleInstallTemplateModule = (tpl: Omit<CustomModuleConfig, 'id' | 'updatedAt'>) => {
    if (customModules.some((m) => m.slug === tpl.slug)) return;
    const created: CustomModuleConfig = {
      ...tpl,
      id: `mod-${tpl.slug}-${Date.now().toString(36)}`,
      updatedAt: new Date().toISOString(),
    };
    onCommit(
      { ...draft, customModules: [...customModules, created] },
      `Added functionality module "${created.name}"`
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. Infrastructure Quotas, Runtime Limits & Snapshots */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Server className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              System infrastructure &amp; runtime controls
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Configure gateway rate limits, upload caps, media cache TTL, compliance retention, and download full platform infrastructure snapshots.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportSnapshot}
              disabled={exporting || !infra.featureFlags.enableAuditExport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {exporting ? 'Exporting…' : 'Export JSON snapshot'}
            </button>
            <button
              type="button"
              onClick={() =>
                onCommit(
                  { ...draft, infrastructure: defaultInfra },
                  'Restored default infrastructure settings'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset defaults
            </button>
            <button
              type="button"
              onClick={handleSaveInfra}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              Save infrastructure
            </button>
          </div>
        </div>

        {exportError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2 text-xs text-red-700 dark:text-red-300"
          >
            {exportError}
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="inf-env" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Environment / Cluster Label
            </label>
            <input
              id="inf-env"
              value={infra.environmentLabel}
              onChange={(e) => updateInfra({ environmentLabel: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="inf-tz" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Default Timezone
            </label>
            <input
              id="inf-tz"
              value={infra.defaultTimezone}
              onChange={(e) => updateInfra({ defaultTimezone: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="inf-cur" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Base Currency
            </label>
            <select
              id="inf-cur"
              value={infra.currencyCode}
              onChange={(e) =>
                updateInfra({
                  currencyCode: e.target.value as InfrastructureSettings['currencyCode'],
                })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="ZAR">ZAR (South African Rand)</option>
              <option value="USD">USD (US Dollar)</option>
              <option value="EUR">EUR (Euro)</option>
              <option value="GBP">GBP (British Pound)</option>
            </select>
          </div>
          <div>
            <label htmlFor="inf-deploy" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Deploy Button Label
            </label>
            <input
              id="inf-deploy"
              value={infra.deployButtonLabel || 'Deploy'}
              onChange={(e) => updateInfra({ deployButtonLabel: e.target.value })}
              placeholder="Deploy"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="inf-bak" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Automated Snapshot Cadence
            </label>
            <select
              id="inf-bak"
              value={infra.backupFrequency}
              onChange={(e) =>
                updateInfra({
                  backupFrequency: e.target.value as InfrastructureSettings['backupFrequency'],
                })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="daily">Daily snapshot</option>
              <option value="weekly">Weekly snapshot</option>
              <option value="manual">Manual export only</option>
            </select>
          </div>
          <div>
            <label htmlFor="inf-rate" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              API Rate Limit (req/min)
            </label>
            <input
              id="inf-rate"
              type="number"
              min={30}
              max={2000}
              value={infra.apiRateLimitPerMinute}
              onChange={(e) =>
                updateInfra({
                  apiRateLimitPerMinute: Math.max(30, Math.min(2000, Number(e.target.value) || 120)),
                })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="inf-upload" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Max Media Upload Size (MB)
            </label>
            <input
              id="inf-upload"
              type="number"
              min={5}
              max={250}
              value={infra.maxUploadSizeMb}
              onChange={(e) =>
                updateInfra({
                  maxUploadSizeMb: Math.max(5, Math.min(250, Number(e.target.value) || 60)),
                })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="inf-ttl" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Edge Media Cache TTL (sec)
            </label>
            <input
              id="inf-ttl"
              type="number"
              min={60}
              max={86400}
              value={infra.mediaCacheTtlSeconds}
              onChange={(e) =>
                updateInfra({
                  mediaCacheTtlSeconds: Math.max(60, Math.min(86400, Number(e.target.value) || 86400)),
                })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="inf-ret" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Audit Log Retention (days)
            </label>
            <input
              id="inf-ret"
              type="number"
              min={30}
              max={3650}
              value={infra.auditLogRetentionDays}
              onChange={(e) =>
                updateInfra({
                  auditLogRetentionDays: Math.max(30, Math.min(3650, Number(e.target.value) || 365)),
                })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Platform Feature Flags */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Platform Feature Flags
          </h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(
              [
                { key: 'enableCustomModules', label: 'Enable Interactive Custom Modules' },
                { key: 'enableApiAccess', label: 'Enable External API & AI Endpoints' },
                { key: 'enableWebhookRetries', label: 'Automatic Outbound Webhook Retries' },
                { key: 'enableAuditExport', label: 'Allow Audit & JSON Snapshot Exports' },
                { key: 'enablePublicPortal', label: 'Public School Self-Signup & Home Preview' },
                { key: 'readOnlyMaintenanceMode', label: 'Read-Only Maintenance Shield Notice' },
              ] as const
            ).map((flag) => (
              <label
                key={flag.key}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <span>{flag.label}</span>
                <input
                  type="checkbox"
                  checked={infra.featureFlags[flag.key]}
                  onChange={(e) => {
                    const nextInfra: InfrastructureSettings = {
                      ...infra,
                      featureFlags: {
                        ...infra.featureFlags,
                        [flag.key]: e.target.checked,
                      },
                    };
                    onCommit(
                      { ...draft, infrastructure: nextInfra },
                      `${e.target.checked ? 'Enabled' : 'Disabled'} flag "${flag.label}"`
                    );
                  }}
                  className="w-4 h-4 accent-[#3B5BDB]"
                />
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Infrastructure Modules Registry */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
            Infrastructure services &amp; platform modules ({infra.infrastructureModules.length})
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Toggle core infrastructure services or register custom caching, routing, backup, or identity modules.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {infra.infrastructureModules.map((mod) => (
            <article
              key={mod.id}
              className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                mod.enabled
                  ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 opacity-75'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {mod.kind} · {mod.regionScope}
                    </div>
                    <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                      {mod.name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="checkbox"
                      aria-label={`Toggle ${mod.name}`}
                      checked={mod.enabled}
                      onChange={(e) => {
                        const nextMods = infra.infrastructureModules.map((m) =>
                          m.id === mod.id ? { ...m, enabled: e.target.checked } : m
                        );
                        onCommit(
                          { ...draft, infrastructure: { ...infra, infrastructureModules: nextMods } },
                          `${e.target.checked ? 'Activated' : 'Paused'} infrastructure module "${mod.name}"`
                        );
                      }}
                      className="w-4 h-4 accent-[#3B5BDB]"
                    />
                    {!mod.builtin && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextMods = infra.infrastructureModules.filter((m) => m.id !== mod.id);
                          onCommit(
                            { ...draft, infrastructure: { ...infra, infrastructureModules: nextMods } },
                            `Removed custom infrastructure module "${mod.name}"`
                          );
                        }}
                        aria-label={`Delete ${mod.name}`}
                        className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {mod.description}
                </p>
              </div>
              {mod.configNotes && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] font-mono text-slate-500">
                  {mod.configNotes}
                </div>
              )}
            </article>
          ))}
        </div>

        <form onSubmit={handleAddInfraModule} className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
            Add infrastructure module
          </h3>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              required
              value={infraModName}
              onChange={(e) => setInfraModName(e.target.value)}
              placeholder="Module name (e.g. Multi-Region Domain Proxy)"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
            <select
              aria-label="Infrastructure module kind"
              value={infraModKind}
              onChange={(e) => setInfraModKind(e.target.value as InfrastructureModuleKind)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="domain_routing">Domain Routing</option>
              <option value="cdn_cache">CDN &amp; Asset Cache</option>
              <option value="backup_snapshot">Backup &amp; Snapshot</option>
              <option value="sso_bridge">SSO / Identity Bridge</option>
              <option value="webhook_retry">Webhook Retry Queue</option>
              <option value="waf_rate_limit">WAF / Rate Limiting</option>
              <option value="audit_archiver">Audit Archiver</option>
              <option value="realtime_sync">Real-Time Sync</option>
              <option value="custom">Custom Infrastructure</option>
            </select>
            <input
              value={infraModRegion}
              onChange={(e) => setInfraModRegion(e.target.value)}
              placeholder="Scope (e.g. All Regional Hubs)"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
            <input
              value={infraModDesc}
              onChange={(e) => setInfraModDesc(e.target.value)}
              placeholder="Describe what this infrastructure module manages…"
              className="sm:col-span-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Register infrastructure module
          </button>
        </form>
      </section>

      {/* 3. Interactive Functionality Workspace Modules Builder */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              Interactive functionality modules ({customModules.length})
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Build real interactive modules pinned directly into the sidebar navigation with KPI cards, workflow checklists, and editable tracker tables.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {STARTER_CUSTOM_MODULES.map((tpl) => {
              const installed = customModules.some((m) => m.slug === tpl.slug);
              return (
                <button
                  key={tpl.slug}
                  type="button"
                  disabled={installed}
                  onClick={() => handleInstallTemplateModule(tpl)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#3B5BDB] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-[#3B5BDB]" aria-hidden="true" />
                  {installed ? `Added: ${tpl.navLabel}` : `Add ${tpl.navLabel}`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-3.5">
          {customModules.map((mod) => (
            <article
              key={mod.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F172A] p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {mod.category} · {mod.moduleType.replace('_', ' ')} · /{mod.slug}
                  </div>
                  <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                    {mod.name}
                  </h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenModule(mod.id)}
                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-2.5 py-1 text-[11px] font-semibold text-[#3B5BDB] dark:text-[#7493FF] cursor-pointer"
                  >
                    Open workspace
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onCommit(
                        {
                          ...draft,
                          customModules: customModules.filter((m) => m.id !== mod.id),
                        },
                        `Removed custom module "${mod.name}"`
                      )
                    }
                    aria-label={`Delete ${mod.name}`}
                    className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {mod.description}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-200/80 dark:border-slate-800 text-xs">
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mod.enabled}
                    onChange={(e) =>
                      onCommit(
                        {
                          ...draft,
                          customModules: customModules.map((m) =>
                            m.id === mod.id ? { ...m, enabled: e.target.checked } : m
                          ),
                        },
                        `${e.target.checked ? 'Enabled' : 'Paused'} custom module "${mod.name}"`
                      )
                    }
                    className="w-3.5 h-3.5 accent-[#3B5BDB]"
                  />
                  Enabled
                </label>
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mod.showInSidebar}
                    onChange={(e) =>
                      onCommit(
                        {
                          ...draft,
                          customModules: customModules.map((m) =>
                            m.id === mod.id ? { ...m, showInSidebar: e.target.checked } : m
                          ),
                        },
                        `${e.target.checked ? 'Pinned' : 'Unpinned'} module "${mod.name}" in sidebar`
                      )
                    }
                    className="w-3.5 h-3.5 accent-[#3B5BDB]"
                  />
                  Pin in sidebar
                </label>
                <span className="text-[11px] font-mono text-slate-500">
                  {mod.fields.length} fields · {mod.checklistItems.length} checklist steps
                </span>
              </div>
            </article>
          ))}
        </div>

        <form onSubmit={handleCreateCustomModule} className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
            Create new interactive functionality module
          </h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              required
              value={modName}
              onChange={(e) => setModName(e.target.value)}
              placeholder="Module title (e.g. Science Fair Judges)"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
            <input
              value={modNavLabel}
              onChange={(e) => setModNavLabel(e.target.value)}
              placeholder="Sidebar label (e.g. Judges)"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
            <select
              aria-label="Custom module category"
              value={modCat}
              onChange={(e) => setModCat(e.target.value as CustomModuleConfig['category'])}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="Operations">Operations</option>
              <option value="Infrastructure">Infrastructure</option>
              <option value="Learning">Learning</option>
              <option value="Security">Security</option>
              <option value="Finance">Finance</option>
              <option value="Community">Community</option>
            </select>
            <select
              aria-label="Custom module layout mode"
              value={modType}
              onChange={(e) => setModType(e.target.value as CustomModuleConfig['moduleType'])}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="tracker">Interactive Tracker Table</option>
              <option value="checklist">Workflow Checklist</option>
              <option value="directory">Resource Directory</option>
              <option value="metrics_hub">Metrics &amp; KPI Hub</option>
            </select>
            <input
              value={modDesc}
              onChange={(e) => setModDesc(e.target.value)}
              placeholder="Purpose & role workflow summary…"
              className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
            <input
              value={modFieldLabels}
              onChange={(e) => setModFieldLabels(e.target.value)}
              placeholder="Comma-separated columns (Title, Campus, Owner)"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
            <input
              value={modTaskLabels}
              onChange={(e) => setModTaskLabels(e.target.value)}
              placeholder="Comma-separated checklist steps"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Create functionality module
          </button>
        </form>
      </section>

      {/* 4. Custom Runtime Key-Value Settings & Sidebar Links */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
            Custom runtime settings ({infra.customSettings.length})
          </h2>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {infra.customSettings.map((st) => (
              <div key={st.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {st.label}{' '}
                    <span className="font-normal text-slate-400">· {st.category}</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 truncate">
                    {st.key} = {st.value}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onCommit(
                      {
                        ...draft,
                        infrastructure: {
                          ...infra,
                          customSettings: infra.customSettings.filter((c) => c.id !== st.id),
                        },
                      },
                      `Removed runtime setting ${st.key}`
                    )
                  }
                  aria-label={`Remove ${st.key}`}
                  className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddRuntimeSetting} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="grid sm:grid-cols-2 gap-2.5">
              <input
                required
                value={settingKey}
                onChange={(e) => setSettingKey(e.target.value)}
                placeholder="KEY_NAME (e.g. MAX_QUIZ_RETRIES)"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
              <select
                aria-label="Runtime setting category"
                value={settingCat}
                onChange={(e) => setSettingCat(e.target.value as CustomRuntimeSetting['category'])}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="Infrastructure">Infrastructure</option>
                <option value="Compliance">Compliance</option>
                <option value="Operations">Operations</option>
                <option value="Feature">Feature</option>
              </select>
              <input
                required
                value={settingLabel}
                onChange={(e) => setSettingLabel(e.target.value)}
                placeholder="Human label (e.g. Quiz Retry Limit)"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
              <input
                required
                value={settingValue}
                onChange={(e) => setSettingValue(e.target.value)}
                placeholder="Value (e.g. 3 attempts)"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add setting
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
            Sidebar navigation shortcuts ({infra.customNavLinks.length})
          </h2>

          {infra.customNavLinks.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No custom sidebar shortcuts pinned yet. Add internal <span className="font-mono">#section:...</span> or verified <span className="font-mono">https://</span> links below.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {infra.customNavLinks.map((lnk) => (
                <div key={lnk.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <span>{lnk.label}</span>
                      {lnk.target.startsWith('https://') && (
                        <ExternalLink className="w-3 h-3 text-slate-400" aria-hidden="true" />
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 truncate">{lnk.target}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onCommit(
                        {
                          ...draft,
                          infrastructure: {
                            ...infra,
                            customNavLinks: infra.customNavLinks.filter((x) => x.id !== lnk.id),
                          },
                        },
                        `Removed sidebar link "${lnk.label}"`
                      )
                    }
                    aria-label={`Remove ${lnk.label}`}
                    className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAddCustomNavLink} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="grid sm:grid-cols-2 gap-2.5">
              <input
                required
                value={navLabel}
                onChange={(e) => setNavLabel(e.target.value)}
                placeholder="Shortcut label (e.g. Science Fair Portal)"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
              <input
                required
                value={navTarget}
                onChange={(e) => setNavTarget(e.target.value)}
                placeholder="#section:hub or https://..."
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Pin sidebar shortcut
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
