import React, { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, ExternalLink, Plus, Users, Video } from 'lucide-react';
import type {
  AddonConfig,
  LiveClassProvider,
  LiveClassSession,
  RoleKey,
  UserRecord,
} from '../types/steamhub';
import {
  ROLE_SHORT_LABELS,
  isAddonEnabled,
  isAdminRole,
  isCourseAssignedToTeacher,
  isLearnerLinkedToActor,
  isSafeActionTarget,
  resolveUserBranchId,
} from '../utils/rbac';
import { formatRelativeTime } from '../utils/storage';

interface LiveClassesViewProps {
  sessions: LiveClassSession[];
  addons: AddonConfig[];
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  scopedBranchId: string;
  onCreateSession: (payload: Omit<LiveClassSession, 'id' | 'joinLogs' | 'status'>) => void;
  onJoinSession: (sessionId: string) => void;
  onUpdateSessionStatus: (sessionId: string, status: LiveClassSession['status']) => void;
}

const TARGETABLE_ROLES: RoleKey[] = ['learner', 'teacher', 'parent', 'regional_manager', 'admin'];

export const LiveClassesView: React.FC<LiveClassesViewProps> = ({
  sessions,
  addons,
  activeUser,
  effectiveRole,
  scopedBranchId,
  onCreateSession,
  onJoinSession,
  onUpdateSessionStatus,
}) => {
  const zoomEnabled = isAddonEnabled(addons, 'addon-zoom-live');
  const gmeetEnabled = isAddonEnabled(addons, 'addon-gmeet-live');
  const isTeacher = effectiveRole === 'teacher';
  const canSchedule = isAdminRole(effectiveRole) || isTeacher;
  const teacherAssignedCourses = activeUser.courseIds || [];

  const [providerFilter, setProviderFilter] = useState<'all' | LiveClassProvider>('all');
  const [selectedSessionId, setSelectedSessionId] = useState<string>(sessions[0]?.id || '');
  const [showCreate, setShowCreate] = useState(false);

  const defaultProvider: LiveClassProvider = zoomEnabled ? 'zoom' : 'gmeet';
  const [provider, setProvider] = useState<LiveClassProvider>(defaultProvider);
  const [title, setTitle] = useState('');
  const [courseName, setCourseName] = useState(
    isTeacher ? teacherAssignedCourses[0] || '' : 'Robotics 1'
  );
  const [targetGrade, setTargetGrade] = useState('Grade 7 · Section A');
  const [targetRoles, setTargetRoles] = useState<RoleKey[]>(['learner', 'teacher']);
  const [scheduledFor, setScheduledFor] = useState('2027-01-22 10:00');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [meetingUrl, setMeetingUrl] = useState('https://zoom.us/j/9842201440');
  const [meetingCode, setMeetingCode] = useState('984-220-1440');

  const resolvedCourseName = isTeacher
    ? teacherAssignedCourses.includes(courseName)
      ? courseName
      : teacherAssignedCourses[0] || ''
    : courseName;

  const visibleSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (s.provider === 'zoom' && !zoomEnabled) return false;
      if (s.provider === 'gmeet' && !gmeetEnabled) return false;
      if (providerFilter !== 'all' && s.provider !== providerFilter) return false;
      if (scopedBranchId !== 'all' && s.branchId !== scopedBranchId) return false;
      if (isTeacher && !isCourseAssignedToTeacher('teacher', activeUser, s.courseName, undefined, s.hostName)) {
        return false;
      }
      if (!canSchedule && !s.targetRoles.includes(effectiveRole)) return false;
      return true;
    });
  }, [sessions, zoomEnabled, gmeetEnabled, providerFilter, scopedBranchId, isTeacher, activeUser, canSchedule, effectiveRole]);

  const activeSession =
    visibleSessions.find((s) => s.id === selectedSessionId) || visibleSessions[0] || null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isTeacher && (!resolvedCourseName || !isCourseAssignedToTeacher('teacher', activeUser, resolvedCourseName))) {
      return;
    }
    const chosenProvider =
      provider === 'zoom' && !zoomEnabled
        ? 'gmeet'
        : provider === 'gmeet' && !gmeetEnabled
        ? 'zoom'
        : provider;
    const fallbackUrl =
      chosenProvider === 'zoom'
        ? 'https://zoom.us/j/9842201440'
        : 'https://meet.google.com/stm-hub-live';
    const cleanUrl = isSafeActionTarget(meetingUrl) ? meetingUrl.trim() : fallbackUrl;
    onCreateSession({
      provider: chosenProvider,
      title: title.trim(),
      courseName: resolvedCourseName.trim() || 'Robotics 1',
      branchId: scopedBranchId === 'all' ? resolveUserBranchId(activeUser) : scopedBranchId,
      hostName: activeUser.displayName,
      targetGrade: targetGrade.trim() || 'All Grades',
      targetRoles: targetRoles.length > 0 ? targetRoles : ['learner', 'teacher'],
      scheduledFor: scheduledFor.trim(),
      durationMinutes: Math.max(15, Number(durationMinutes) || 45),
      meetingUrl: cleanUrl,
      meetingCode: meetingCode.trim() || 'LIVE-ROOM',
    });
    setTitle('');
    setShowCreate(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Virtual Classrooms · {zoomEnabled ? 'Zoom Live Active' : 'Zoom Paused'} · {gmeetEnabled ? 'Google Meet Active' : 'Google Meet Paused'}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Live classes & meetings
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Launch Zoom virtual classes or host Google Meet sessions targeted to specific grades, sections, and staff roles with automatic join logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] p-1">
            <button
              type="button"
              onClick={() => setProviderFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                providerFilter === 'all' ? 'bg-[#3B5BDB] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              All
            </button>
            {zoomEnabled && (
              <button
                type="button"
                onClick={() => setProviderFilter('zoom')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  providerFilter === 'zoom' ? 'bg-[#3B5BDB] text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Zoom
              </button>
            )}
            {gmeetEnabled && (
              <button
                type="button"
                onClick={() => setProviderFilter('gmeet')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  providerFilter === 'gmeet' ? 'bg-[#3B5BDB] text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Google Meet
              </button>
            )}
          </div>

          {canSchedule && (zoomEnabled || gmeetEnabled) && (
            <button
              type="button"
              onClick={() => setShowCreate((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Schedule live session
            </button>
          )}
        </div>
      </div>

      {canSchedule && showCreate && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Schedule Zoom or Google Meet live class
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label htmlFor="lc-prov" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Provider
              </label>
              <select
                id="lc-prov"
                value={provider}
                onChange={(e) => {
                  const p = e.target.value as LiveClassProvider;
                  setProvider(p);
                  if (p === 'zoom') {
                    setMeetingUrl('https://zoom.us/j/9842201440');
                    setMeetingCode('984-220-1440');
                  } else {
                    setMeetingUrl('https://meet.google.com/stm-hub-live');
                    setMeetingCode('stm-hub-live');
                  }
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {zoomEnabled && <option value="zoom">Zoom Live Class</option>}
                {gmeetEnabled && <option value="gmeet">Google Meet</option>}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="lc-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Session title
              </label>
              <input
                id="lc-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Grade 8 Python Algorithms Lab"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="lc-grade" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Grade / Section
              </label>
              <input
                id="lc-grade"
                value={targetGrade}
                onChange={(e) => setTargetGrade(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="lc-course" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Course track
              </label>
              {isTeacher ? (
                <select
                  id="lc-course"
                  value={resolvedCourseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  {teacherAssignedCourses.length === 0 ? (
                    <option value="">No assigned courses</option>
                  ) : (
                    teacherAssignedCourses.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))
                  )}
                </select>
              ) : (
                <input
                  id="lc-course"
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              )}
            </div>
            <div>
              <label htmlFor="lc-time" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Scheduled time
              </label>
              <input
                id="lc-time"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="lc-url" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                HTTPS meeting link
              </label>
              <input
                id="lc-url"
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Targeted roles:
            </span>
            {TARGETABLE_ROLES.map((r) => (
              <label key={r} className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={targetRoles.includes(r)}
                  onChange={() =>
                    setTargetRoles((prev) =>
                      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]
                    )
                  }
                  className="accent-[#3B5BDB]"
                />
                {ROLE_SHORT_LABELS[r]}
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white text-xs font-semibold cursor-pointer"
            >
              Publish session
            </button>
          </div>
        </form>
      )}

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Session list */}
        <div className="lg:col-span-7 space-y-3">
          {visibleSessions.map((ses) => {
            const safeHref = isSafeActionTarget(ses.meetingUrl) ? ses.meetingUrl : '#';
            const selected = activeSession?.id === ses.id;
            return (
              <article
                key={ses.id}
                onClick={() => setSelectedSessionId(ses.id)}
                className={`rounded-xl border p-5 transition-colors cursor-pointer ${
                  selected
                    ? 'border-[#3B5BDB] bg-white dark:bg-[#131C31]'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] hover:border-slate-300'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span className={ses.provider === 'zoom' ? 'text-[#3B5BDB] dark:text-[#7493FF]' : 'text-emerald-600 dark:text-emerald-400'}>
                        {ses.provider === 'zoom' ? 'Zoom Live' : 'Google Meet'}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500 dark:text-slate-400">{ses.targetGrade}</span>
                      <span className="text-slate-400">·</span>
                      <span
                        className={
                          ses.status === 'live'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : ses.status === 'ended'
                            ? 'text-slate-500'
                            : 'text-amber-600 dark:text-amber-400'
                        }
                      >
                        {ses.status === 'live' ? 'Live now' : ses.status === 'ended' ? 'Ended' : 'Scheduled'}
                      </span>
                    </div>
                    <h2 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                      {ses.title}
                    </h2>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Host: {ses.hostName} · {ses.courseName} · Roles: {ses.targetRoles.map((r) => ROLE_SHORT_LABELS[r]).join(', ')}
                    </div>
                    <div className="mt-1.5 flex items-center gap-3 text-xs font-mono text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                        {ses.scheduledFor} ({ses.durationMinutes}m)
                      </span>
                      <span>Code: {ses.meetingCode}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {canSchedule && ses.status === 'scheduled' && (
                      <button
                        type="button"
                        onClick={() => onUpdateSessionStatus(ses.id, 'live')}
                        className="rounded-lg border border-emerald-300 dark:border-emerald-800 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                      >
                        Go Live
                      </button>
                    )}
                    {canSchedule && ses.status === 'live' && (
                      <button
                        type="button"
                        onClick={() => onUpdateSessionStatus(ses.id, 'ended')}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        End
                      </button>
                    )}
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onJoinSession(ses.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-1.5 text-xs font-semibold"
                    >
                      <Video className="w-3.5 h-3.5" aria-hidden="true" />
                      Join & log attendance
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Automatic Student & Staff Join Logs */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 self-start">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Users className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              Automatic join logs
            </h2>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {activeSession?.joinLogs.length || 0} attendees
            </span>
          </div>

          {!activeSession ? (
            <p className="text-xs text-slate-500">Select a live class to inspect attendance join logs.</p>
          ) : (() => {
            const visibleLogs = isTeacher
              ? activeSession.joinLogs.filter(
                  (log) =>
                    log.role !== 'learner' ||
                    isLearnerLinkedToActor('teacher', activeUser, log.userId)
                )
              : activeSession.joinLogs;
            return visibleLogs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No linked participants have joined this session yet. Clicking Join records attendance automatically.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleLogs.map((log) => (
                  <div key={log.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                        {log.userName}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {ROLE_SHORT_LABELS[log.role]}
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {formatRelativeTime(log.joinedAt)}
                    </span>
                  </div>
                ))}
              </div>
            );
          })()}
        </section>
      </div>
    </div>
  );
};
