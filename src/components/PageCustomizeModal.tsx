import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  FolderPlus,
  Plus,
  RotateCcw,
  Save,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import type {
  NavSection,
  PageCustomItemConfig,
  PageDropdownGroupOverride,
  PlatformSettings,
} from '../types/steamhub';
import {
  PAGE_DEFAULT_DROPDOWNS,
  SHARED_DROPDOWN_KEYS,
  propagateGlobalOptionChanges,
  resolveDropdownOptions,
} from '../utils/schoolFeatures';
import { getAllAvailableCourses, getAllAvailableRegions } from '../utils/rbac';
import { isSafeActionTarget } from '../utils/rbac';

interface PageCustomizeModalProps {
  open: boolean;
  section: NavSection;
  defaultNavLabel: string;
  siteConfig: PlatformSettings;
  onClose: () => void;
  onSaveSiteConfig: (next: PlatformSettings, auditLabel: string) => void;
}

export const PageCustomizeModal: React.FC<PageCustomizeModalProps> = ({
  open,
  section,
  defaultNavLabel,
  siteConfig,
  onClose,
  onSaveSiteConfig,
}) => {
  const [navLabel, setNavLabel] = useState('');
  const [navHidden, setNavHidden] = useState(false);
  const [pageTitle, setPageTitle] = useState('');
  const [pageSubtitle, setPageSubtitle] = useState('');
  const [pageEyebrow, setPageEyebrow] = useState('');
  const [dropdowns, setDropdowns] = useState<Record<string, PageDropdownGroupOverride>>({});
  const [customItems, setCustomItems] = useState<PageCustomItemConfig[]>([]);

  // New dropdown group form
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupItems, setNewGroupItems] = useState('');

  // Per-group "Add option" inputs
  const [addOptionDrafts, setAddOptionDrafts] = useState<Record<string, string>>({});

  // New custom page item form
  const [ciLabel, setCiLabel] = useState('');
  const [ciValue, setCiValue] = useState('');
  const [ciKind, setCiKind] = useState<PageCustomItemConfig['kind']>('link');

  useEffect(() => {
    if (!open) return;
    const navOv = siteConfig.sidebarNavOverrides?.[section];
    const hdrOv = siteConfig.sectionPageOverrides?.[section];
    setNavLabel(navOv?.label || defaultNavLabel);
    setNavHidden(Boolean(navOv?.hidden));
    setPageTitle(hdrOv?.title || '');
    setPageSubtitle(hdrOv?.subtitle || '');
    setPageEyebrow(hdrOv?.eyebrow || '');
    setDropdowns(JSON.parse(JSON.stringify(siteConfig.pageDropdownOverrides?.[section] || {})));
    setCustomItems(JSON.parse(JSON.stringify(siteConfig.pageCustomItems?.[section] || [])));
    setNewGroupName('');
    setNewGroupItems('');
    setAddOptionDrafts({});
    setCiLabel('');
    setCiValue('');
  }, [open, section, defaultNavLabel, siteConfig]);

  const defaultGroups = useMemo(() => {
    const raw = PAGE_DEFAULT_DROPDOWNS[section] || [];
    const liveRegions = getAllAvailableRegions(siteConfig);
    const liveCourses = getAllAvailableCourses(siteConfig);
    return raw.map((g) => {
      if (g.key === 'regions') return { ...g, items: liveRegions };
      if (g.key === 'courses') return { ...g, items: liveCourses };
      if (section === 'hub' && g.key === 'categories') {
        const merged = Array.from(
          new Set([...g.items, ...(siteConfig.customAppCategories || [])])
        );
        return { ...g, items: merged };
      }
      return g;
    });
  }, [section, siteConfig]);

  const allGroupKeys = useMemo(() => {
    const keys = new Set<string>(defaultGroups.map((g) => g.key));
    Object.keys(dropdowns).forEach((k) => keys.add(k));
    return [...keys];
  }, [defaultGroups, dropdowns]);

  if (!open) return null;

  const updateGroup = (
    groupKey: string,
    updater: (prev: PageDropdownGroupOverride) => PageDropdownGroupOverride
  ) => {
    setDropdowns((prev) => ({
      ...prev,
      [groupKey]: updater(prev[groupKey] || {}),
    }));
  };

  const handleRenameItem = (groupKey: string, originalVal: string, newLabel: string) => {
    updateGroup(groupKey, (prev) => ({
      ...prev,
      renamedItems: {
        ...(prev.renamedItems || {}),
        [originalVal]: newLabel,
      },
    }));
  };

  const handleToggleHideItem = (groupKey: string, originalVal: string) => {
    updateGroup(groupKey, (prev) => {
      const hidden = new Set(prev.hiddenItems || []);
      if (hidden.has(originalVal)) hidden.delete(originalVal);
      else hidden.add(originalVal);
      return { ...prev, hiddenItems: [...hidden] };
    });
  };

  const handleAddOption = (groupKey: string, explicitValue?: string) => {
    const raw = (explicitValue || addOptionDrafts[groupKey] || '').trim();
    if (!raw) return;
    updateGroup(groupKey, (prev) => ({
      ...prev,
      customItems: [...(prev.customItems || []), raw],
    }));
    setAddOptionDrafts((prev) => ({ ...prev, [groupKey]: '' }));
  };

  const handleDeleteCustomOption = (groupKey: string, val: string) => {
    updateGroup(groupKey, (prev) => ({
      ...prev,
      customItems: (prev.customItems || []).filter((c: string) => c !== val),
    }));
  };

  const handleAddNewGroup = () => {
    const label = newGroupName.trim();
    if (!label) return;
    const key =
      label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '') || `group_${Date.now().toString(36)}`;
    const initialItems = newGroupItems
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setDropdowns((prev) => ({
      ...prev,
      [key]: {
        groupLabel: label,
        customItems: initialItems.length ? initialItems : ['Default Option'],
        renamedItems: {},
        hiddenItems: [],
      },
    }));
    setNewGroupName('');
    setNewGroupItems('');
  };

  const handleDeleteCustomGroup = (groupKey: string) => {
    setDropdowns((prev) => {
      const next = { ...prev };
      delete next[groupKey];
      return next;
    });
  };

  const handleAddCustomItem = () => {
    if (!ciLabel.trim()) return;
    const val = ciValue.trim() || (ciKind === 'link' ? '#section:overview' : ciLabel.trim());
    setCustomItems((prev) => [
      ...prev,
      {
        id: `pci-${Date.now().toString(36)}`,
        label: ciLabel.trim(),
        value: val,
        kind: ciKind,
      },
    ]);
    setCiLabel('');
    setCiValue('');
  };

  const handleSave = () => {
    const nextNavOverrides = {
      ...(siteConfig.sidebarNavOverrides || {}),
      [section]: {
        ...(siteConfig.sidebarNavOverrides?.[section] || {}),
        label: navLabel.trim() || defaultNavLabel,
        hidden: section === 'settings' ? false : navHidden,
      },
    };
    const nextHdrOverrides = {
      ...(siteConfig.sectionPageOverrides || {}),
      [section]: {
        title: pageTitle.trim() || undefined,
        subtitle: pageSubtitle.trim() || undefined,
        eyebrow: pageEyebrow.trim() || undefined,
      },
    };
    const nextCustomItems = {
      ...(siteConfig.pageCustomItems || {}),
      [section]: customItems,
    };
    const propagated = propagateGlobalOptionChanges(siteConfig, section, dropdowns);

    onSaveSiteConfig(
      {
        ...siteConfig,
        sidebarNavOverrides: nextNavOverrides,
        sectionPageOverrides: nextHdrOverrides,
        pageDropdownOverrides: propagated.nextDropdownOverrides,
        pageCustomItems: nextCustomItems,
        ...(propagated.nextCustomRegions ? { customRegions: propagated.nextCustomRegions } : {}),
        ...(propagated.nextCustomCourses ? { customCourses: propagated.nextCustomCourses } : {}),
        ...(propagated.nextCustomAppCategories ? { customAppCategories: propagated.nextCustomAppCategories } : {}),
        updatedAt: new Date().toISOString(),
      },
      `Saved "${navLabel.trim() || defaultNavLabel}" settings (synced globally)`
    );
    onClose();
  };

  const handleReset = () => {
    setNavLabel(defaultNavLabel);
    setNavHidden(false);
    setPageTitle('');
    setPageSubtitle('');
    setPageEyebrow('');
    setDropdowns({});
    setCustomItems([]);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/60"
      role="dialog"
      aria-modal="true"
      aria-label={`Customize ${defaultNavLabel} page`}
    >
      <div className="h-full w-full max-w-xl bg-white dark:bg-[#0F172A] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Settings2 className="w-5 h-5 text-[#3B5BDB] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                Page Settings &amp; Custom Items · {defaultNavLabel}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Rename menu &amp; dropdown items, add custom dropdowns, or add new items to this page.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close page settings"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* 1. Sidebar Label & Page Header */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Menu Label &amp; Page Heading
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="pc-nav-label" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Sidebar menu label
                </label>
                <input
                  id="pc-nav-label"
                  value={navLabel}
                  onChange={(e) => setNavLabel(e.target.value)}
                  placeholder={defaultNavLabel}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex items-end pb-1.5">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={section === 'settings'}
                    checked={section === 'settings' ? false : navHidden}
                    onChange={(e) => setNavHidden(e.target.checked)}
                    className="w-4 h-4 accent-[#3B5BDB]"
                  />
                  Hide from sidebar {section === 'settings' ? '(locked)' : ''}
                </label>
              </div>
              <div>
                <label htmlFor="pc-eyebrow" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Custom eyebrow / badge
                </label>
                <input
                  id="pc-eyebrow"
                  value={pageEyebrow}
                  onChange={(e) => setPageEyebrow(e.target.value)}
                  placeholder="Optional banner label"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="pc-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Custom page title
                </label>
                <input
                  id="pc-title"
                  value={pageTitle}
                  onChange={(e) => setPageTitle(e.target.value)}
                  placeholder={`Default: ${defaultNavLabel}`}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="pc-subtitle" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Custom page subtitle / notice
                </label>
                <input
                  id="pc-subtitle"
                  value={pageSubtitle}
                  onChange={(e) => setPageSubtitle(e.target.value)}
                  placeholder="Optional description displayed at the top of this page"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </section>

          {/* 2. Dropdown & Setting Items Editor */}
          <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Dropdown &amp; Setting Items (Rename &amp; Add Custom Options)
            </h3>

            {allGroupKeys.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No built-in dropdowns configured for this page yet. Create a custom dropdown below.
              </p>
            ) : (
              <div className="space-y-3">
                {allGroupKeys.map((gKey) => {
                  const def = defaultGroups.find((g) => g.key === gKey);
                  const ov = dropdowns[gKey] || {};
                  const displayLabel = ov.groupLabel || def?.label || gKey;
                  const baseItems = def?.items || [];
                  const hiddenSet = new Set(ov.hiddenItems || []);
                  const customList = ov.customItems || [];

                  return (
                    <div
                      key={gKey}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131C31] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          value={displayLabel}
                          aria-label={`Dropdown group name ${gKey}`}
                          onChange={(e) =>
                            updateGroup(gKey, (prev) => ({ ...prev, groupLabel: e.target.value }))
                          }
                          className="flex-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-bold text-slate-900 dark:text-slate-100"
                        />
                        {SHARED_DROPDOWN_KEYS.has(gKey) && (
                          <span className="shrink-0 text-[10px] font-semibold text-[#3B5BDB] dark:text-[#7493FF]">
                            Synced app-wide
                          </span>
                        )}
                        {!def && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomGroup(gKey)}
                            aria-label={`Remove dropdown ${displayLabel}`}
                            className="p-1.5 rounded-md text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        {baseItems.map((orig) => {
                          const isHidden = hiddenSet.has(orig);
                          const currentLabel = ov.renamedItems?.[orig] ?? orig;
                          return (
                            <div key={orig} className="flex items-center gap-2">
                              <input
                                value={currentLabel}
                                onChange={(e) => handleRenameItem(gKey, orig, e.target.value)}
                                aria-label={`Rename ${orig}`}
                                className={`flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs ${
                                  isHidden
                                    ? 'line-through text-slate-400'
                                    : 'text-slate-800 dark:text-slate-200'
                                }`}
                              />
                              <button
                                type="button"
                                onClick={() => handleToggleHideItem(gKey, orig)}
                                title={isHidden ? 'Show item' : 'Hide item'}
                                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                              >
                                {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          );
                        })}

                        {customList.map((cust: string) => (
                          <div key={cust} className="flex items-center gap-2">
                            <input
                              value={ov.renamedItems?.[cust] ?? cust}
                              onChange={(e) => handleRenameItem(gKey, cust, e.target.value)}
                              aria-label={`Rename custom option ${cust}`}
                              className="flex-1 rounded-md border border-[#3B5BDB]/40 bg-blue-50/40 dark:bg-blue-950/20 px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100"
                            />
                            <span className="text-[10px] font-semibold text-[#3B5BDB] dark:text-[#7493FF]">
                              Custom
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomOption(gKey, cust)}
                              aria-label={`Delete custom option ${cust}`}
                              className="p-1 rounded-md text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <input
                          value={addOptionDrafts[gKey] || ''}
                          onChange={(e) =>
                            setAddOptionDrafts((prev) => ({ ...prev, [gKey]: e.target.value }))
                          }
                          placeholder={`Add new item to "${displayLabel}"…`}
                          className="flex-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddOption(gKey, e.currentTarget.value);
                            }
                          }}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            const val = (e.currentTarget.previousElementSibling as HTMLInputElement | null)?.value;
                            handleAddOption(gKey, val || undefined);
                          }}
                          className="inline-flex items-center gap-1 rounded-md bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3 h-3" /> Add
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Add New Custom Dropdown Group */}
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <FolderPlus className="w-3.5 h-3.5 text-[#3B5BDB]" />
                Add new custom dropdown / setting group
              </div>
              <div className="grid sm:grid-cols-2 gap-2">
                <input
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="Dropdown name (e.g. Campus Track)"
                  className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  value={newGroupItems}
                  onChange={(e) => setNewGroupItems(e.target.value)}
                  placeholder="Options comma-separated (e.g. A, B, C)"
                  className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <button
                type="button"
                onClick={handleAddNewGroup}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Dropdown Group
              </button>
            </div>
          </section>

          {/* 3. Custom Page Items (Links / Notes / Badges) */}
          <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Custom Page Items &amp; Quick Shortcuts ({customItems.length})
            </h3>
            {customItems.length > 0 && (
              <div className="space-y-2">
                {customItems.map((ci) => (
                  <div
                    key={ci.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131C31] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{ci.label}</span>
                      <span className="ml-2 text-[10px] font-mono text-slate-400 uppercase">{ci.kind}</span>
                      <div className="text-[11px] text-slate-500 truncate">{ci.value}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCustomItems((prev) => prev.filter((item) => item.id !== ci.id))}
                      aria-label={`Delete item ${ci.label}`}
                      className="p-1 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="grid sm:grid-cols-3 gap-2">
              <select
                aria-label="Custom item type"
                value={ciKind}
                onChange={(e) => setCiKind(e.target.value as PageCustomItemConfig['kind'])}
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="link">Shortcut Link</option>
                <option value="note">Notice / Note</option>
                <option value="badge">Status Badge</option>
              </select>
              <input
                value={ciLabel}
                onChange={(e) => setCiLabel(e.target.value)}
                placeholder="Item label (e.g. Exam Guide)"
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
              <input
                value={ciValue}
                onChange={(e) => setCiValue(e.target.value)}
                placeholder={ciKind === 'link' ? 'https:// or #section:hub' : 'Details / text'}
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="button"
              onClick={handleAddCustomItem}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Custom Item
            </button>
          </section>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#131C31]">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset defaults
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save Page Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface PageCustomBannerProps {
  section: NavSection;
  siteConfig: PlatformSettings;
  onNavigate: (target: NavSection) => void;
}

export const PageCustomBanner: React.FC<PageCustomBannerProps> = ({
  section,
  siteConfig,
  onNavigate,
}) => {
  const hdr = siteConfig.sectionPageOverrides?.[section];
  const customItems = siteConfig.pageCustomItems?.[section] || [];
  const customGroups = siteConfig.pageDropdownOverrides?.[section] || {};
  const defaultKeys = new Set((PAGE_DEFAULT_DROPDOWNS[section] || []).map((g) => g.key));
  const extraGroups = Object.entries(customGroups).filter(([k]) => !defaultKeys.has(k));

  const [selectedValues, setSelectedValues] = useState<Record<string, string>>({});
  const [collapsed, setCollapsed] = useState(false);

  const hasContent =
    Boolean(hdr?.eyebrow || hdr?.title || hdr?.subtitle) ||
    customItems.length > 0 ||
    extraGroups.length > 0;

  if (!hasContent) return null;

  return (
    <div className="mb-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] px-4 py-3 space-y-2.5 no-print">
      {(hdr?.eyebrow || hdr?.title || hdr?.subtitle) && (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {hdr?.eyebrow && (
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#3B5BDB] dark:text-[#7493FF]">
                {hdr.eyebrow}
              </div>
            )}
            {hdr?.title && (
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{hdr.title}</div>
            )}
            {hdr?.subtitle && (
              <div className="text-xs text-slate-600 dark:text-slate-400">{hdr.subtitle}</div>
            )}
          </div>
          {(customItems.length > 0 || extraGroups.length > 0) && (
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
              aria-label={collapsed ? 'Expand custom items' : 'Collapse custom items'}
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          )}
        </div>
      )}

      {!collapsed && (customItems.length > 0 || extraGroups.length > 0) && (
        <div className="flex flex-wrap items-center gap-3">
          {extraGroups.map(([gKey, ov]) => {
            const opts = resolveDropdownOptions([], ov);
            return (
              <label key={gKey} className="inline-flex items-center gap-1.5 text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {ov.groupLabel || gKey}:
                </span>
                <select
                  value={selectedValues[gKey] || opts[0]?.value || ''}
                  onChange={(e) =>
                    setSelectedValues((prev) => ({ ...prev, [gKey]: e.target.value }))
                  }
                  className="rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-xs text-slate-900 dark:text-slate-100"
                >
                  {opts.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}

          {customItems.map((ci) => {
            if (ci.kind === 'link' && ci.value.startsWith('#section:')) {
              return (
                <button
                  key={ci.id}
                  type="button"
                  onClick={() => onNavigate(ci.value.slice('#section:'.length) as NavSection)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#3B5BDB]/30 bg-blue-50/70 dark:bg-blue-950/30 px-2.5 py-1 text-xs font-semibold text-[#3B5BDB] dark:text-[#7493FF] cursor-pointer"
                >
                  <ExternalLink className="w-3 h-3" /> {ci.label}
                </button>
              );
            }
            if (ci.kind === 'link' && isSafeActionTarget(ci.value)) {
              return (
                <a
                  key={ci.id}
                  href={ci.value}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-[#3B5BDB]/30 bg-blue-50/70 dark:bg-blue-950/30 px-2.5 py-1 text-xs font-semibold text-[#3B5BDB] dark:text-[#7493FF]"
                >
                  <ExternalLink className="w-3 h-3" /> {ci.label}
                </a>
              );
            }
            if (ci.kind === 'badge') {
              return (
                <span
                  key={ci.id}
                  className="inline-flex items-center rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  {ci.label}: {ci.value}
                </span>
              );
            }
            return (
              <span
                key={ci.id}
                className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-md px-2.5 py-1"
              >
                <strong className="font-semibold">{ci.label}:</strong> {ci.value}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};
