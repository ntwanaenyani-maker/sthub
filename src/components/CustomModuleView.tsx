import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckSquare,
  Download,
  ExternalLink,
  Layers,
  Plus,
  Search,
  SlidersHorizontal,
  Square,
  Trash2,
} from 'lucide-react';
import type {
  CustomModuleConfig,
  CustomModuleEntry,
  NavSection,
  RoleKey,
  UserRecord,
} from '../types/steamhub';
import { canAllocateCoursesOrModules, isSafeActionTarget, isSuperAdmin } from '../utils/rbac';

interface CustomModuleViewProps {
  modules: CustomModuleConfig[];
  selectedModuleId: string | null;
  onSelectModule: (moduleId: string) => void;
  entriesByModule: Record<string, CustomModuleEntry[]>;
  checklistStateByModule: Record<string, Record<string, boolean>>;
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  availableSections: NavSection[];
  onAddEntry: (moduleId: string, entry: CustomModuleEntry) => void;
  onCycleEntryStatus: (moduleId: string, entryId: string) => void;
  onDeleteEntry: (moduleId: string, entryId: string) => void;
  onToggleChecklist: (moduleId: string, itemId: string, nextCompleted: boolean) => void;
  onAddChecklistItem?: (moduleId: string, label: string) => void;
  onNavigate: (section: NavSection) => void;
}

export const CustomModuleView: React.FC<CustomModuleViewProps> = ({
  modules,
  selectedModuleId,
  onSelectModule,
  entriesByModule,
  checklistStateByModule,
  activeUser,
  effectiveRole,
  availableSections,
  onAddEntry,
  onCycleEntryStatus,
  onDeleteEntry,
  onToggleChecklist,
  onAddChecklistItem,
  onNavigate,
}) => {
  const canSuperManage = isSuperAdmin(effectiveRole);
  const canConfigureModuleStructure = canAllocateCoursesOrModules(effectiveRole);
  const canEditRecords =
    effectiveRole === 'super_admin' ||
    effectiveRole === 'admin' ||
    effectiveRole === 'regional_manager' ||
    effectiveRole === 'teacher';

  const visibleModules = useMemo(
    () =>
      modules.filter((m) => {
        if (!m.enabled && !canSuperManage) return false;
        if (canSuperManage || m.allowedRoles === 'all') return true;
        return m.allowedRoles.includes(effectiveRole);
      }),
    [modules, canSuperManage, effectiveRole]
  );

  const activeModule =
    visibleModules.find((m) => m.id === selectedModuleId) || visibleModules[0] || null;

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Pending' | 'Completed'>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [draftStatus, setDraftStatus] = useState<CustomModuleEntry['status']>('Active');
  const [newTaskLabel, setNewTaskLabel] = useState('');

  const entries: CustomModuleEntry[] = useMemo(() => {
    if (!activeModule) return [];
    return entriesByModule[activeModule.id] ?? activeModule.seedEntries ?? [];
  }, [activeModule, entriesByModule]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
      if (!q) return true;
      return Object.values(entry.values).some((v) => String(v).toLowerCase().includes(q));
    });
  }, [entries, searchQuery, statusFilter]);

  const checklistCompletedCount = useMemo(() => {
    if (!activeModule) return 0;
    const stateMap = checklistStateByModule[activeModule.id] || {};
    return activeModule.checklistItems.filter((item) =>
      item.id in stateMap ? stateMap[item.id] : item.completed
    ).length;
  }, [activeModule, checklistStateByModule]);

  const handleActionTarget = (target: string | undefined) => {
    if (!target || !isSafeActionTarget(target)) return;
    if (target.startsWith('#section:')) {
      const sec = target.slice('#section:'.length) as NavSection;
      if (availableSections.includes(sec)) {
        onNavigate(sec);
      }
      return;
    }
    window.location.assign(target);
  };

  const handleCreateEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModule) return;
    const nextValues: Record<string, string> = {};
    for (const field of activeModule.fields) {
      const raw = (draftValues[field.label] ?? '').trim();
      if (field.required && !raw) return;
      nextValues[field.label] =
        raw || (field.type === 'select' && field.options?.[0] ? field.options[0] : '—');
    }
    onAddEntry(activeModule.id, {
      id: `ent-${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
      status: draftStatus,
      values: nextValues,
    });
    setDraftValues({});
    setShowAddForm(false);
  };

  const handleExportCsv = () => {
    if (!activeModule) return;
    const headers = ['ID', 'Status', 'Created At', ...activeModule.fields.map((f) => f.label)];
    const escapeCell = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = filteredEntries.map((row) =>
      [
        row.id,
        row.status,
        row.createdAt.slice(0, 10),
        ...activeModule.fields.map((f) => row.values[f.label] || ''),
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeModule.slug || 'module'}-records.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Modules &amp; Infrastructure · {activeModule ? activeModule.category : 'Workspace'} ·{' '}
            {activeModule ? activeModule.moduleType.replace('_', ' ') : 'Interactive'}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {activeModule ? activeModule.name : 'Custom functionality modules'}
          </h1>
          {activeModule?.description && (
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-3xl">
              {activeModule.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeModule && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export CSV
            </button>
          )}
          {canSuperManage && (
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              Manage modules
            </button>
          )}
        </div>
      </div>

      {/* Module Switcher */}
      {visibleModules.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {visibleModules.map((mod) => {
            const active = mod.id === activeModule?.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onSelectModule(mod.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#3B5BDB] bg-[#3B5BDB] text-white'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {mod.navLabel || mod.name}
                {!mod.enabled && <span className="opacity-75">(Paused)</span>}
              </button>
            );
          })}
        </div>
      )}

      {!activeModule ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-8 text-center">
          <Layers className="w-8 h-8 text-slate-400 mx-auto mb-2" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No custom functionality modules enabled yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Super Administrators can create interactive workspace modules in Settings → Infrastructure or using the AI Builder.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Metrics Grid */}
          {activeModule.kpis.length > 0 && (
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {activeModule.kpis.map((kpi, idx) => (
                <div
                  key={`${activeModule.id}-kpi-${idx}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4"
                >
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                    {kpi.label}
                  </div>
                  <div className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
                    {kpi.value}
                  </div>
                  {kpi.hint && (
                    <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {kpi.hint}
                    </div>
                  )}
                </div>
              ))}
            </section>
          )}

          {/* Quick Actions Bar */}
          {activeModule.quickActions && activeModule.quickActions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {activeModule.quickActions
                .filter((qa) => isSafeActionTarget(qa.target))
                .map((qa, idx) => {
                  const isInternal = qa.target.startsWith('#section:');
                  if (isInternal) {
                    return (
                      <button
                        key={`${activeModule.id}-qa-${idx}`}
                        type="button"
                        onClick={() => handleActionTarget(qa.target)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:border-[#3B5BDB] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                      >
                        {qa.label}
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    );
                  }
                  return (
                    <a
                      key={`${activeModule.id}-qa-${idx}`}
                      href={qa.target}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:border-[#3B5BDB] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      {qa.label}
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  );
                })}
            </div>
          )}

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Operational Records Table (2 cols) */}
            <section className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Module records ({filteredEntries.length})
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Signed in as {activeUser.displayName} · Click status to cycle workflow state
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter rows…"
                      className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 w-40"
                    />
                  </div>
                  <select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                  >
                    <option value="all">All statuses</option>
                    <option value="Active">Active</option>
                    <option value="Pending">Pending</option>
                    <option value="Completed">Completed</option>
                  </select>
                  {canEditRecords && (
                    <button
                      type="button"
                      onClick={() => setShowAddForm((prev) => !prev)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Log entry
                    </button>
                  )}
                </div>
              </div>

              {showAddForm && canEditRecords && (
                <form
                  onSubmit={handleCreateEntry}
                  className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-3"
                >
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {activeModule.fields.map((fld) => (
                      <div key={fld.id}>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {fld.label} {fld.required ? '*' : ''}
                        </label>
                        {fld.type === 'select' ? (
                          <select
                            required={fld.required}
                            value={draftValues[fld.label] ?? fld.options?.[0] ?? ''}
                            onChange={(e) =>
                              setDraftValues({ ...draftValues, [fld.label]: e.target.value })
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                          >
                            {(fld.options || ['Standard', 'Priority']).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={fld.type === 'number' ? 'number' : fld.type === 'date' ? 'date' : 'text'}
                            required={fld.required}
                            value={draftValues[fld.label] ?? ''}
                            onChange={(e) =>
                              setDraftValues({ ...draftValues, [fld.label]: e.target.value })
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                          />
                        )}
                      </div>
                    ))}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Initial Status
                      </label>
                      <select
                        value={draftStatus}
                        onChange={(e) => setDraftStatus(e.target.value as CustomModuleEntry['status'])}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      >
                        <option value="Active">Active</option>
                        <option value="Pending">Pending</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      Save record
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {filteredEntries.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    No matching records found
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Adjust your filter or log a new entry for {activeModule.navLabel}.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500 dark:text-slate-400">
                        {activeModule.fields.map((fld) => (
                          <th key={fld.id} className="py-2.5 px-4 font-semibold whitespace-nowrap">
                            {fld.label}
                          </th>
                        ))}
                        <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Status</th>
                        <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredEntries.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          {activeModule.fields.map((fld) => (
                            <td
                              key={fld.id}
                              className={`py-2.5 px-4 text-slate-800 dark:text-slate-200 ${
                                fld.type === 'number' ? 'font-mono tabular-nums' : ''
                              }`}
                            >
                              {row.values[fld.label] || '—'}
                            </td>
                          ))}
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <button
                              type="button"
                              disabled={!canEditRecords}
                              onClick={() => onCycleEntryStatus(activeModule.id, row.id)}
                              className={`text-xs font-semibold cursor-pointer disabled:cursor-default ${
                                row.status === 'Completed'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : row.status === 'Pending'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-[#3B5BDB] dark:text-[#7493FF]'
                              }`}
                            >
                              {row.status}
                            </button>
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {canEditRecords && (
                              <button
                                type="button"
                                onClick={() => onDeleteEntry(activeModule.id, row.id)}
                                aria-label="Remove record"
                                className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Interactive Workflow Checklist (1 col) */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Workflow checklist
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {checklistCompletedCount} of {activeModule.checklistItems.length} steps verified
                  </p>
                </div>
              </div>

              {activeModule.checklistItems.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No checklist tasks configured for this module yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activeModule.checklistItems.map((item) => {
                    const stateMap = checklistStateByModule[activeModule.id] || {};
                    const checked = item.id in stateMap ? stateMap[item.id] : item.completed;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onToggleChecklist(activeModule.id, item.id, !checked)}
                        className="w-full py-2.5 first:pt-0 last:pb-0 flex items-start gap-2.5 text-left cursor-pointer"
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div
                            className={`text-xs font-medium ${
                              checked
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {item.label}
                          </div>
                          {item.owner && (
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              Owner: {item.owner}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {canConfigureModuleStructure && onAddChecklistItem ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newTaskLabel.trim()) return;
                    onAddChecklistItem(activeModule.id, newTaskLabel.trim());
                    setNewTaskLabel('');
                  }}
                  className="pt-2 border-t border-slate-100 dark:border-slate-800 flex gap-2"
                >
                  <input
                    value={newTaskLabel}
                    onChange={(e) => setNewTaskLabel(e.target.value)}
                    placeholder="Add workflow step…"
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Add
                  </button>
                </form>
              ) : (
                <p className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  Module allocation and workflow steps are managed by Administrators.
                </p>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
