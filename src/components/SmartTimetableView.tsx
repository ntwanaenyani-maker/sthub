import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import type {
  RoleKey,
  SchoolOrganization,
  SmartTimetableConfig,
  SmartTimetableDay,
  SmartTimetableEntry,
  UserRecord,
} from '../types/steamhub';
import { isAdminRole } from '../utils/rbac';
import {
  DEFAULT_SMART_TIMETABLES,
  detectTimetableConflicts,
  resolveDropdownOptions,
} from '../utils/schoolFeatures';

interface SmartTimetableViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
  effectiveRole?: RoleKey;
  timetables?: SmartTimetableConfig[];
  onChangeTimetables?: (next: SmartTimetableConfig[]) => void;
  slotTypeOverride?: {
    renamedItems?: Record<string, string>;
    customItems?: string[];
    hiddenItems?: string[];
  };
}

const ALL_DAYS: SmartTimetableDay[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const SmartTimetableView: React.FC<SmartTimetableViewProps> = ({
  activeUser,
  activeSchool,
  effectiveRole,
  timetables,
  onChangeTimetables,
  slotTypeOverride,
}) => {
  const actorRole = effectiveRole || activeUser?.role || 'admin';
  const canEdit = isAdminRole(actorRole) || actorRole === 'teacher';

  const [localList, setLocalList] = useState<SmartTimetableConfig[]>(
    timetables && timetables.length > 0 ? timetables : DEFAULT_SMART_TIMETABLES
  );
  const allTimetables =
    timetables && timetables.length > 0 ? timetables : localList;

  const commitTimetables = (next: SmartTimetableConfig[]) => {
    setLocalList(next);
    if (onChangeTimetables) onChangeTimetables(next);
  };

  const [selectedId, setSelectedId] = useState(allTimetables[0]?.id || '');
  const activeTimetable =
    allTimetables.find((t) => t.id === selectedId) || allTimetables[0] || null;

  const [activeDay, setActiveDay] = useState<SmartTimetableDay>('Monday');
  const [editMode, setEditMode] = useState(false);
  const [showNewForm, setShowNewForm] = useState(false);

  // Create new timetable form state
  const [newCohort, setNewCohort] = useState('');
  const [newTerm, setNewTerm] = useState('Term 1 · 2027');
  const [newDesc, setNewDesc] = useState('');
  const [newDays, setNewDays] = useState<SmartTimetableDay[]>([
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
  ]);
  const [newUseStarter, setNewUseStarter] = useState(true);

  // Add slot state
  const [slotTime, setSlotTime] = useState('14:30 - 15:20');
  const [slotSubject, setSlotSubject] = useState('');
  const [slotTeacher, setSlotTeacher] = useState('');
  const [slotRoom, setSlotRoom] = useState('');
  const [slotType, setSlotType] = useState<string>('Core');

  const slotTypeOptions = useMemo(
    () =>
      resolveDropdownOptions(['Core', 'Lab', 'Activity', 'Break'], slotTypeOverride),
    [slotTypeOverride]
  );

  const visibleDays = activeTimetable?.days.length ? activeTimetable.days : ALL_DAYS.slice(0, 5);
  const safeActiveDay = visibleDays.includes(activeDay) ? activeDay : visibleDays[0];

  const conflicts = useMemo(
    () => (activeTimetable ? detectTimetableConflicts(activeTimetable.entries) : []),
    [activeTimetable]
  );

  const dayEntries = useMemo(() => {
    if (!activeTimetable) return [];
    return activeTimetable.entries
      .filter((e) => e.day === safeActiveDay)
      .sort((a, b) => a.time.localeCompare(b.time));
  }, [activeTimetable, safeActiveDay]);

  const handleCreateTimetable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCohort.trim() || newDays.length === 0) return;
    const id = `tt-${Date.now().toString(36)}`;
    const starterEntries: SmartTimetableEntry[] = newUseStarter
      ? [
          { id: `${id}-1`, day: newDays[0], time: '08:00 - 08:50', subject: 'Mathematics', teacher: 'Mr. Sipho Dlamini', room: 'Room 101', type: 'Core' },
          { id: `${id}-2`, day: newDays[0], time: '08:55 - 09:45', subject: 'Science / Robotics Lab', teacher: 'Mrs. Linda Naidoo', room: 'Innovation Lab A', type: 'Lab' },
          { id: `${id}-3`, day: newDays[0], time: '09:50 - 10:15', subject: 'Morning Break', teacher: 'All Staff', room: 'Courtyard', type: 'Break' },
          { id: `${id}-4`, day: newDays[0], time: '10:20 - 11:10', subject: 'English Home Language', teacher: 'Ms. Chloe van Wyk', room: 'Room 204', type: 'Core' },
        ]
      : [];
    const created: SmartTimetableConfig = {
      id,
      cohortName: newCohort.trim(),
      termLabel: newTerm.trim() || 'Term 1 · 2027',
      description: newDesc.trim() || 'Custom school timetable.',
      days: [...newDays],
      entries: starterEntries,
      updatedAt: new Date().toISOString(),
    };
    commitTimetables([created, ...allTimetables]);
    setSelectedId(id);
    setActiveDay(newDays[0]);
    setEditMode(true);
    setShowNewForm(false);
    setNewCohort('');
    setNewDesc('');
  };

  const handleDeleteTimetable = () => {
    if (!activeTimetable || allTimetables.length <= 1) return;
    const remaining = allTimetables.filter((t) => t.id !== activeTimetable.id);
    commitTimetables(remaining);
    setSelectedId(remaining[0]?.id || '');
    setEditMode(false);
  };

  const updateActiveMeta = (patch: Partial<SmartTimetableConfig>) => {
    if (!activeTimetable) return;
    commitTimetables(
      allTimetables.map((t) =>
        t.id === activeTimetable.id
          ? { ...t, ...patch, updatedAt: new Date().toISOString() }
          : t
      )
    );
  };

  const updateSlot = (slotId: string, patch: Partial<SmartTimetableEntry>) => {
    if (!activeTimetable) return;
    updateActiveMeta({
      entries: activeTimetable.entries.map((e) => (e.id === slotId ? { ...e, ...patch } : e)),
    });
  };

  const deleteSlot = (slotId: string) => {
    if (!activeTimetable) return;
    updateActiveMeta({
      entries: activeTimetable.entries.filter((e) => e.id !== slotId),
    });
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTimetable || !slotSubject.trim() || !slotTime.trim()) return;
    const nextEntry: SmartTimetableEntry = {
      id: `slot-${Date.now().toString(36)}`,
      day: safeActiveDay,
      time: slotTime.trim(),
      subject: slotSubject.trim(),
      teacher: slotTeacher.trim() || 'TBA',
      room: slotRoom.trim() || 'Room TBA',
      type: (['Core', 'Lab', 'Activity', 'Break'].includes(slotType)
        ? slotType
        : 'Core') as SmartTimetableEntry['type'],
    };
    updateActiveMeta({ entries: [...activeTimetable.entries, nextEntry] });
    setSlotSubject('');
    setSlotTeacher('');
    setSlotRoom('');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Calendar className="w-6 h-6 text-[#3B5BDB]" aria-hidden="true" />
            Smart Timetable &amp; Classroom Allocation Engine
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Create new class timetables, edit every period inline, and catch teacher or classroom clashes live for {activeSchool?.name || 'SteamHub'}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => setShowNewForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                New Timetable
              </button>
              <button
                type="button"
                onClick={() => setEditMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  editMode
                    ? 'border-[#3B5BDB] bg-blue-50 dark:bg-blue-950/40 text-[#3B5BDB] dark:text-[#7493FF]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                {editMode ? 'Done Editing' : 'Edit Timetable'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Print / Export PDF
          </button>
        </div>
      </div>

      {/* Create New Timetable Form */}
      {canEdit && showNewForm && (
        <form
          onSubmit={handleCreateTimetable}
          className="rounded-xl border border-[#3B5BDB]/30 bg-white dark:bg-[#131C31] p-5 space-y-4 no-print"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Create New Smart Timetable
          </h2>
          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Cohort / Grade Name</span>
              <input
                required
                value={newCohort}
                onChange={(e) => setNewCohort(e.target.value)}
                placeholder="e.g. Grade 9B (Robotics)"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Term / Session</span>
              <input
                value={newTerm}
                onChange={(e) => setNewTerm(e.target.value)}
                placeholder="Term 1 · 2027"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Description</span>
              <input
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Short note about this schedule"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Days:</span>
            {ALL_DAYS.map((d) => {
              const checked = newDays.includes(d);
              return (
                <label key={d} className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setNewDays((prev) =>
                        e.target.checked
                          ? ALL_DAYS.filter((item) => item === d || prev.includes(item))
                          : prev.filter((item) => item !== d)
                      )
                    }
                  />
                  {d.slice(0, 3)}
                </label>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={newUseStarter}
                onChange={(e) => setNewUseStarter(e.target.checked)}
                className="w-4 h-4 accent-[#3B5BDB]"
              />
              Populate with starter periods template
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white text-xs font-semibold cursor-pointer"
              >
                Create Timetable
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Cohort Picker & Day Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 shadow-xs no-print">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="tt-grd" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Selected Timetable:
          </label>
          <select
            id="tt-grd"
            value={activeTimetable?.id || ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 font-semibold"
          >
            {allTimetables.map((tt) => (
              <option key={tt.id} value={tt.id}>
                {tt.cohortName} ({tt.termLabel})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
          {visibleDays.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setActiveDay(d)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                safeActiveDay === d
                  ? 'bg-white dark:bg-[#131C31] text-[#3B5BDB] dark:text-[#7493FF] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {d.slice(0, 3)}
            </button>
          ))}
        </div>
      </div>

      {/* Clash Detection Banner */}
      {conflicts.length > 0 ? (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <div className="space-y-0.5">
            <strong>{conflicts.length} scheduling clash(es) detected:</strong>
            {conflicts.map((c, idx) => (
              <div key={idx}>
                {c.day} {c.time} — {c.kind === 'teacher' ? 'Teacher' : 'Room'} &ldquo;{c.resource}&rdquo; double-booked ({c.subjects.join(' & ')})
              </div>
            ))}
          </div>
        </div>
      ) : (
        activeTimetable && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2 no-print">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            Zero teacher or classroom clashes detected across {activeTimetable.entries.length} scheduled periods.
          </div>
        )
      )}

      {/* Rename / Delete Meta Bar when Editing */}
      {activeTimetable && canEdit && editMode && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 flex flex-wrap items-end justify-between gap-3 no-print">
          <div className="grid sm:grid-cols-2 gap-3 flex-1 min-w-[260px] text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Timetable Name</span>
              <input
                value={activeTimetable.cohortName}
                onChange={(e) => updateActiveMeta({ cohortName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-semibold"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Term Label</span>
              <input
                value={activeTimetable.termLabel}
                onChange={(e) => updateActiveMeta({ termLabel: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
            </label>
          </div>
          {allTimetables.length > 1 && (
            <button
              type="button"
              onClick={handleDeleteTimetable}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Timetable
            </button>
          )}
        </div>
      )}

      {/* Main Timetable Table */}
      {activeTimetable && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              {activeTimetable.cohortName} · {safeActiveDay} Schedule ({dayEntries.length} periods)
            </h2>
            <span className="text-xs font-mono text-slate-500">{activeTimetable.termLabel}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                  {editMode && <th className="py-2.5 px-2 no-print">Day</th>}
                  <th className="py-2.5 px-2">Time Period</th>
                  <th className="py-2.5 px-2">Subject Module</th>
                  <th className="py-2.5 px-2">Educator</th>
                  <th className="py-2.5 px-2">Room / Lab</th>
                  <th className="py-2.5 px-2">Category</th>
                  {canEdit && editMode && <th className="py-2.5 px-2 text-right no-print">Del</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {dayEntries.length === 0 ? (
                  <tr>
                    <td colSpan={editMode ? 7 : 5} className="py-6 text-center text-slate-400">
                      No periods scheduled for {safeActiveDay}. Add a period below.
                    </td>
                  </tr>
                ) : (
                  dayEntries.map((p) => (
                    <tr key={p.id}>
                      {editMode && (
                        <td className="py-2 px-2 no-print">
                          <select
                            value={p.day}
                            onChange={(e) =>
                              updateSlot(p.id, { day: e.target.value as SmartTimetableDay })
                            }
                            aria-label="Period day"
                            className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 py-1 text-xs"
                          >
                            {visibleDays.map((d) => (
                              <option key={d} value={d}>
                                {d.slice(0, 3)}
                              </option>
                            ))}
                          </select>
                        </td>
                      )}
                      <td className="py-2 px-2 font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {canEdit && editMode ? (
                          <input
                            value={p.time}
                            onChange={(e) => updateSlot(p.id, { time: e.target.value })}
                            aria-label="Period time"
                            className="w-28 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-xs font-mono"
                          />
                        ) : (
                          p.time
                        )}
                      </td>
                      <td className="py-2 px-2 font-bold text-slate-900 dark:text-slate-100">
                        {canEdit && editMode ? (
                          <input
                            value={p.subject}
                            onChange={(e) => updateSlot(p.id, { subject: e.target.value })}
                            aria-label="Period subject"
                            className="w-full min-w-[140px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-xs font-semibold"
                          />
                        ) : (
                          p.subject
                        )}
                      </td>
                      <td className="py-2 px-2">
                        {canEdit && editMode ? (
                          <input
                            value={p.teacher}
                            onChange={(e) => updateSlot(p.id, { teacher: e.target.value })}
                            aria-label="Period teacher"
                            className="w-full min-w-[120px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-xs"
                          />
                        ) : (
                          p.teacher
                        )}
                      </td>
                      <td className="py-2 px-2 font-mono text-[#3B5BDB] dark:text-[#7493FF]">
                        {canEdit && editMode ? (
                          <input
                            value={p.room}
                            onChange={(e) => updateSlot(p.id, { room: e.target.value })}
                            aria-label="Period room"
                            className="w-full min-w-[110px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-xs font-mono"
                          />
                        ) : (
                          p.room
                        )}
                      </td>
                      <td className="py-2 px-2">
                        {canEdit && editMode ? (
                          <select
                            value={p.type}
                            onChange={(e) =>
                              updateSlot(p.id, { type: e.target.value as SmartTimetableEntry['type'] })
                            }
                            aria-label="Period category"
                            className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 py-1 text-xs"
                          >
                            {slotTypeOptions.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              p.type === 'Lab'
                                ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                                : p.type === 'Core'
                                ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                                : p.type === 'Break'
                                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                                : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {slotTypeOptions.find((o) => o.value === p.type)?.label || p.type}
                          </span>
                        )}
                      </td>
                      {canEdit && editMode && (
                        <td className="py-2 px-2 text-right no-print">
                          <button
                            type="button"
                            onClick={() => deleteSlot(p.id)}
                            aria-label={`Delete ${p.subject}`}
                            className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {canEdit && (
            <form
              onSubmit={handleAddSlot}
              className="pt-4 border-t border-slate-200 dark:border-slate-800 grid sm:grid-cols-6 gap-2 text-xs no-print"
            >
              <input
                required
                value={slotTime}
                onChange={(e) => setSlotTime(e.target.value)}
                placeholder="08:00 - 08:50"
                aria-label="New slot time"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono"
              />
              <input
                required
                value={slotSubject}
                onChange={(e) => setSlotSubject(e.target.value)}
                placeholder="Subject name"
                aria-label="New slot subject"
                className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
              />
              <input
                value={slotTeacher}
                onChange={(e) => setSlotTeacher(e.target.value)}
                placeholder="Educator"
                aria-label="New slot teacher"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
              />
              <input
                value={slotRoom}
                onChange={(e) => setSlotRoom(e.target.value)}
                placeholder="Room / Lab"
                aria-label="New slot room"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
              />
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="New slot category"
                  value={slotType}
                  onChange={(e) => setSlotType(e.target.value)}
                  className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
                >
                  {slotTypeOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-1.5 font-semibold cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
