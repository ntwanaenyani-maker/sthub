import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  ExternalLink,
  Play,
  Plus,
  X,
  RotateCw,
  Maximize2,
  Minimize2,
  Copy,
  Check,
  Lock,
  Cpu,
  Box,
  Code2,
  Terminal,
  Calculator,
  FlaskConical,
  Keyboard,
  Smartphone,
  Palette,
  Microscope,
  Puzzle,
  Gamepad2,
  Blocks,
  Sparkles,
  Power,
  Trash2,
  Sliders,
} from 'lucide-react';
import type { AppCategory, RoleKey, SteamApp, UserRecord } from '../types/steamhub';
import { isAdminRole } from '../utils/rbac';
import { getAuthHeaders } from '../lib/authHeaders';
import { resolveHubAdminSourceUrl, resolveHubFallbackUrl } from '../data/hubFallbackUrls';
import { DesignStudioWorkspace, TypingTrainerWorkspace } from './BuiltInHubWorkspaces';
import { DEFAULT_APP_CATEGORIES, mergeAppCategories } from '../utils/schoolFeatures';

interface InnovatorHubViewProps {
  apps: SteamApp[];
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  theme: 'light' | 'dark';
  customCategories?: string[];
  onUpdateCategories?: (next: string[]) => void;
  onLaunchApp: (appId: string) => void;
  onAddApp: (app: Omit<SteamApp, 'id' | 'launchCount' | 'weeklyDelta'>, customUrl?: string) => void;
  onUpdateApp?: (appId: string, updates: Partial<SteamApp>, customUrl?: string) => void;
  onToggleApp: (appId: string) => void;
  onDeleteApp: (appId: string) => void;
}

function renderAppIcon(iconKey: string) {
  switch (iconKey) {
    case 'cpu':
      return <Cpu className="w-5 h-5" />;
    case 'box':
      return <Box className="w-5 h-5" />;
    case 'code':
      return <Code2 className="w-5 h-5" />;
    case 'terminal':
      return <Terminal className="w-5 h-5" />;
    case 'calculator':
      return <Calculator className="w-5 h-5" />;
    case 'flask':
      return <FlaskConical className="w-5 h-5" />;
    case 'keyboard':
      return <Keyboard className="w-5 h-5" />;
    case 'smartphone':
      return <Smartphone className="w-5 h-5" />;
    case 'palette':
      return <Palette className="w-5 h-5" />;
    case 'microscope':
      return <Microscope className="w-5 h-5" />;
    case 'puzzle':
      return <Puzzle className="w-5 h-5" />;
    case 'gamepad':
      return <Gamepad2 className="w-5 h-5" />;
    case 'blocks':
      return <Blocks className="w-5 h-5" />;
    default:
      return <Sparkles className="w-5 h-5" />;
  }
}

export const InnovatorHubView: React.FC<InnovatorHubViewProps> = ({
  apps,
  activeUser,
  effectiveRole,
  theme,
  customCategories,
  onUpdateCategories,
  onLaunchApp,
  onAddApp,
  onUpdateApp,
  onToggleApp,
  onDeleteApp,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | AppCategory>('All');
  const [launchedApp, setLaunchedApp] = useState<SteamApp | null>(null);
  const [frameReloadKey, setFrameReloadKey] = useState(0);
  const [frameLoading, setFrameLoading] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showCatManager, setShowCatManager] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const [localCustomCats, setLocalCustomCats] = useState<string[]>(customCategories || []);
  const effectiveCustomCats = customCategories ?? localCustomCats;
  const allCategories = useMemo(
    () => mergeAppCategories(effectiveCustomCats, apps),
    [effectiveCustomCats, apps]
  );
  const filterCategories = useMemo(() => ['All', ...allCategories], [allCategories]);

  const commitCategories = (next: string[]) => {
    setLocalCustomCats(next);
    if (onUpdateCategories) onUpdateCategories(next);
  };

  // Server-resolved admin-only URLs (strictly empty for non-admin sessions)
  const [adminUrlMap, setAdminUrlMap] = useState<Record<string, string>>({});
  const [backendHubMode, setBackendHubMode] = useState<'checking' | 'express' | 'static'>('checking');

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCat, setNewCat] = useState<AppCategory>('Coding');
  const [newUrl, setNewUrl] = useState('');

  const [editingApp, setEditingApp] = useState<SteamApp | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCat, setEditCat] = useState<AppCategory>('Coding');
  const [editUrl, setEditUrl] = useState('');

  const handleStartEdit = (app: SteamApp) => {
    setEditingApp(app);
    setEditName(app.name);
    setEditDesc(app.description);
    setEditCat(app.category);
    setEditUrl(resolveAdminUrl(app) || '');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingApp || !editName.trim() || !onUpdateApp) return;
    onUpdateApp(
      editingApp.id,
      {
        name: editName.trim(),
        description: editDesc.trim(),
        category: editCat,
      },
      editUrl.trim() ? editUrl.trim() : undefined
    );
    setEditingApp(null);
  };

  const canAdmin = isAdminRole(effectiveRole);
  const isCustomLimited = Boolean(activeUser.accessPolicy) && !canAdmin && activeUser.role === effectiveRole;

  // Probe whether Express hub API is live (vs static Netlify hosting) and load admin source URLs
  useEffect(() => {
    let cancelled = false;
    const loadHubBackend = async () => {
      try {
        const headers = canAdmin ? await getAuthHeaders() : {};
        const resp = await fetch('/api/hub/apps', { headers, credentials: 'same-origin' });
        const contentType = (resp.headers.get('content-type') || '').toLowerCase();
        if (!resp.ok || !contentType.includes('application/json')) {
          if (!cancelled) {
            setBackendHubMode('static');
            setAdminUrlMap({});
          }
          return;
        }
        const payload = await resp.json().catch(() => null);
        if (!payload || !Array.isArray(payload.apps) || cancelled) {
          if (!cancelled) {
            setBackendHubMode('static');
            setAdminUrlMap({});
          }
          return;
        }
        setBackendHubMode('express');
        if (!canAdmin || !payload.canViewUrls) {
          setAdminUrlMap({});
          return;
        }
        const map: Record<string, string> = {};
        for (const item of payload.apps as Array<{ id: string; url?: string }>) {
          if (item.url) map[item.id] = item.url;
        }
        setAdminUrlMap(map);
      } catch {
        if (!cancelled) {
          setBackendHubMode('static');
          setAdminUrlMap({});
        }
      }
    };
    void loadHubBackend();
    return () => {
      cancelled = true;
    };
  }, [canAdmin]);

  // Allow Escape to close the in-app workspace viewer
  useEffect(() => {
    if (!launchedApp) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLaunchedApp(null);
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [launchedApp]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return apps.filter((a) => {
      if (!canAdmin && !a.enabled) return false;
      if (isCustomLimited && !activeUser.appIds.includes(a.id)) return false;
      if (category !== 'All' && a.category !== category) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });
  }, [apps, query, category, canAdmin, isCustomLimited, activeUser.appIds]);

  const resolveAdminUrl = (app: SteamApp): string | undefined => {
    if (!canAdmin) return undefined;
    return (
      adminUrlMap[app.id] ||
      app.url ||
      (backendHubMode === 'static' ? resolveHubAdminSourceUrl(app) : undefined)
    );
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUrl = newUrl.trim();
    if (!newName.trim() || !cleanedUrl.startsWith('https://')) return;
    onAddApp(
      {
        name: newName.trim(),
        description: newDesc.trim() || 'Curated STEAM learning tool.',
        category: newCat,
        framePolicy: 'direct',
        enabled: true,
        accentColor: '#3B5BDB',
        iconKey: 'code',
      },
      cleanedUrl
    );
    setNewName('');
    setNewDesc('');
    setNewUrl('');
    setShowAddForm(false);
  };

  const handleOpen = (app: SteamApp) => {
    onLaunchApp(app.id);
    setFrameLoading(app.framePolicy !== 'builtin');
    setFrameReloadKey((k) => k + 1);
    setLaunchedApp(app);
  };

  const handleCopyUrl = async (app: SteamApp) => {
    const url = resolveAdminUrl(app);
    if (!url || !navigator.clipboard) return;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedId(app.id);
    setTimeout(() => {
      setCopiedId((curr) => (curr === app.id ? null : curr));
    }, 2000);
  };

  const launchedAdminUrl = launchedApp ? resolveAdminUrl(launchedApp) : undefined;
  // Use the opaque Express launcher when running full-stack; fall back cleanly to allowlisted HTTPS URLs on Netlify static hosting
  const launchedFrameSrc = useMemo(() => {
    if (!launchedApp || launchedApp.framePolicy === 'builtin') return '';
    if (backendHubMode === 'checking') return '';
    if (backendHubMode === 'express') {
      return `/api/hub/launch/${encodeURIComponent(launchedApp.id)}?theme=${theme}&r=${frameReloadKey}`;
    }
    return resolveHubFallbackUrl(launchedApp) || '';
  }, [launchedApp, backendHubMode, theme, frameReloadKey]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            My Innovator Hub · {apps.filter((a) => a.enabled).length} enabled apps
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            STEAM tools launcher
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Launch coding, robotics, 3D design, and virtual science environments directly inside SteamHub.
          </p>
        </div>

        {canAdmin && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setShowCatManager((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
              Manage categories
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add app
            </button>
          </div>
        )}
      </div>

      {canAdmin && showCatManager && (
        <section className="rounded-xl border border-[#3B5BDB]/30 bg-white dark:bg-[#131C31] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Manage Innovator Hub Categories
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add new categories or remove unused custom categories. Changes apply immediately to filter tabs and app forms.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCatManager(false)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {allCategories.map((cat) => {
              const isDefault = (DEFAULT_APP_CATEGORIES as readonly string[]).includes(cat);
              const count = apps.filter((a) => a.category.toLowerCase() === cat.toLowerCase()).length;
              return (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200"
                >
                  <span>{cat}</span>
                  <span className="font-mono text-[10px] text-slate-400">({count})</span>
                  {!isDefault && (
                    <button
                      type="button"
                      onClick={() => {
                        commitCategories(effectiveCustomCats.filter((c) => c !== cat));
                        if (category === cat) setCategory('All');
                      }}
                      aria-label={`Remove category ${cat}`}
                      className="text-red-500 hover:text-red-700 cursor-pointer ml-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const cleaned = newCategoryName.trim();
              if (!cleaned) return;
              if (!allCategories.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
                commitCategories([...effectiveCustomCats, cleaned]);
              }
              setNewCat(cleaned);
              setNewCategoryName('');
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="New category name (e.g. AI & ML, Drones, Media)"
              aria-label="New category name"
              className="flex-1 min-w-[220px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add category
            </button>
          </form>
        </section>
      )}

      {canAdmin && showAddForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <div>
            <label htmlFor="app-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              App name
            </label>
            <input
              id="app-name"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="GeoGebra Classic"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="app-url" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              HTTPS URL (admin only)
            </label>
            <input
              id="app-url"
              type="url"
              required
              pattern="https://.*"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://www.geogebra.org/"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="app-cat" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Category
            </label>
            <select
              id="app-cat"
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as AppCategory)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {allCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="app-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Short description
            </label>
            <input
              id="app-desc"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Interactive geometry and algebra"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B5BDB] text-white hover:bg-[#324FC4] cursor-pointer"
            >
              Save app
            </button>
          </div>
        </form>
      )}

      {/* Search + Category filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 self-start">
          {filterCategories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === c
                  ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search apps, robotics, coding…"
            aria-label="Search STEAM apps"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
          />
        </div>
      </div>

      {/* App grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-10 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No STEAM tools match "{query}".
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((app) => {
            const adminUrl = resolveAdminUrl(app);
            return (
              <article
                key={app.id}
                className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 flex flex-col justify-between transition-colors hover:border-slate-300 dark:hover:border-slate-700 ${
                  !app.enabled ? 'opacity-60' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: app.accentColor }}
                    >
                      {renderAppIcon(app.iconKey)}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {app.launchCount.toLocaleString()} launches
                    </span>
                  </div>
                  <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-slate-100">
                    {app.name}
                  </h2>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {app.category} · {app.enabled ? 'Enabled' : 'Disabled'}
                  </div>
                  <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {app.description}
                  </p>
                  {canAdmin && adminUrl && (
                    <p
                      title={adminUrl}
                      className="mt-2.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate"
                    >
                      {adminUrl}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpen(app)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    Launch in app
                  </button>
                  {canAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(app)}
                        aria-label={`Edit ${app.name}`}
                        title="Edit app name, category, description & URL"
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Sliders className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleApp(app.id)}
                        aria-label={`${app.enabled ? 'Disable' : 'Enable'} ${app.name}`}
                        title={app.enabled ? 'Disable app' : 'Enable app'}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteApp(app.id)}
                        aria-label={`Delete ${app.name}`}
                        title="Delete app"
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Edit App Modal */}
      {editingApp && canAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleSaveEdit} className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Edit Innovator Hub App: {editingApp.name}
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">App Name</label>
                <input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">HTTPS URL / Join Class Link</label>
                <input
                  type="url"
                  required
                  pattern="https://.*"
                  value={editUrl}
                  onChange={(e) => setEditUrl(e.target.value)}
                  placeholder="https://www.tinkercad.com/joinclass/..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100 font-mono text-[11px]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Category</label>
                <select
                  value={editCat}
                  onChange={(e) => setEditCat(e.target.value as AppCategory)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
                >
                  {allCategories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingApp(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B5BDB] text-white hover:bg-[#324FC4] cursor-pointer"
              >
                Save changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Embedded in-app workspace viewer (external links strictly hidden from non-admins) */}
      {launchedApp && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 ${
            isFullscreen ? 'p-0' : 'p-2 sm:p-5'
          }`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="launch-workspace-title"
        >
          <div
            className={`flex flex-col w-full bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xl ${
              isFullscreen ? 'h-full rounded-none border-0' : 'h-[92vh] max-w-[1440px] rounded-xl'
            }`}
          >
            {/* Workspace top bar */}
            <header className="shrink-0 flex items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: launchedApp.accentColor }}
                >
                  {renderAppIcon(launchedApp.iconKey)}
                </span>
                <div className="min-w-0">
                  <h2
                    id="launch-workspace-title"
                    className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate"
                  >
                    {launchedApp.name}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {launchedApp.category} · SteamHub workspace
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setFrameLoading(true);
                    setFrameReloadKey((k) => k + 1);
                  }}
                  aria-label="Reload workspace"
                  title="Reload"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsFullscreen((prev) => !prev)}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Expand fullscreen'}
                  title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLaunchedApp(null);
                    setIsFullscreen(false);
                  }}
                  aria-label="Close workspace"
                  title="Close (Esc)"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span className="hidden sm:inline">Close</span>
                </button>
              </div>
            </header>

            {/* Admin-only source link bar — never rendered for non-admin roles */}
            {canAdmin && (
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-xs">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <Lock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                  <span className="font-semibold text-slate-600 dark:text-slate-400 shrink-0">
                    Admin link:
                  </span>
                  {launchedAdminUrl ? (
                    <span className="font-mono text-slate-800 dark:text-slate-200 truncate select-all">
                      {launchedAdminUrl}
                    </span>
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400">
                      Sign in with an administrator account to reveal the source URL.
                    </span>
                  )}
                </div>

                {launchedAdminUrl && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(launchedApp)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {copiedId === launchedApp.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                    <a
                      href={launchedAdminUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#3B5BDB] hover:bg-[#324FC4] text-white font-semibold"
                    >
                      Open external
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* Embedded app viewport */}
            <div className="relative flex-1 bg-slate-100 dark:bg-[#0B1120] overflow-hidden">
              {launchedApp.framePolicy === 'builtin' ? (
                launchedApp.id === 'typing' ? (
                  <TypingTrainerWorkspace key={`typing-${frameReloadKey}`} />
                ) : (
                  <DesignStudioWorkspace key={`design-${frameReloadKey}`} />
                )
              ) : backendHubMode === 'checking' ? (
                <div className="flex h-full items-center justify-center bg-[#F6F7FA] dark:bg-[#0B1120]">
                  <div className="text-center">
                    <div className="w-7 h-7 mx-auto rounded-full border-2 border-[#3B5BDB] border-t-transparent animate-spin" />
                    <p className="mt-2.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                      Connecting {launchedApp.name}…
                    </p>
                  </div>
                </div>
              ) : !launchedFrameSrc ? (
                <div className="flex h-full items-center justify-center p-6 text-center">
                  <div className="max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6">
                    <Lock className="w-6 h-6 text-[#3B5BDB] mx-auto mb-3" aria-hidden="true" />
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {launchedApp.name} restricts embedded viewing
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                      Ask your SteamHub administrator if you need supervised external access to this platform.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {frameLoading && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#F6F7FA]/85 dark:bg-[#0B1120]/85 z-10">
                      <div className="text-center">
                        <div className="w-7 h-7 mx-auto rounded-full border-2 border-[#3B5BDB] border-t-transparent animate-spin" />
                        <p className="mt-2.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                          Loading {launchedApp.name} inside SteamHub…
                        </p>
                      </div>
                    </div>
                  )}
                  <iframe
                    key={launchedFrameSrc}
                    src={launchedFrameSrc}
                    title={launchedApp.name}
                    onLoad={() => setFrameLoading(false)}
                    referrerPolicy="no-referrer"
                    {...(launchedApp.framePolicy === 'restricted'
                      ? {}
                      : {
                          sandbox:
                            'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals',
                        })}
                    allow="fullscreen; clipboard-read; clipboard-write"
                    className="w-full h-full border-0 bg-white dark:bg-[#0B1120]"
                  />
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
