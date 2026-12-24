import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Flame,
  Trophy,
  Award,
  TrendingUp,
  CheckSquare,
  Square,
  CalendarClock,
  FileText,
  Copy,
  Printer,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import type {
  AppStateData,
  NavSection,
  RoleKey,
  UserRecord,
} from '../types/steamhub';
import { ROLE_LABELS, formatZar, getLinkedLearnerIds, isAdminRole, resolveUserBranchId } from '../utils/rbac';
import { computeAnalyticsSummary, buildContentPopularity } from '../utils/analytics';
import { formatRelativeTime } from '../utils/storage';
import {
  buildParentWeeklyDigest,
  computeChecklistProgress,
  getOnboardingChecklistForRole,
  getUpcomingDeadlines,
} from '../utils/freeTierFeatures';
import { DEFAULT_TRANSPORT_STUDENTS } from './LoctransieTransportView';

interface OverviewViewProps {
  data: AppStateData;
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  theme: 'light' | 'dark';
  scopedBranchId?: string;
  onboardingProgress?: Record<string, boolean>;
  onToggleOnboardingItem?: (itemId: string) => void;
  onDispatchReminder?: (title: string, body: string) => void;
  onNavigate: (section: NavSection) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  data,
  activeUser,
  effectiveRole,
  theme,
  scopedBranchId = 'all',
  onboardingProgress = {},
  onToggleOnboardingItem,
  onDispatchReminder,
  onNavigate,
}) => {
  const [digestCopied, setDigestCopied] = useState(false);
  const isDark = theme === 'dark';
  const branchUsers =
    scopedBranchId === 'all'
      ? data.users
      : data.users.filter((u) => resolveUserBranchId(u) === scopedBranchId);
  const branchInvoices =
    scopedBranchId === 'all'
      ? data.invoices
      : data.invoices.filter((i) => (i.branchId || 'br-gn') === scopedBranchId);
  const activeBranch = data.branches.find((b) => b.id === scopedBranchId);

  const summary = computeAnalyticsSummary(
    data.activityTimeline,
    data.sessions,
    data.content,
    data.apps,
    '7d'
  );
  const topContent = buildContentPopularity(data.content, data.apps, 'all').slice(0, 5);
  const miniTimeline = data.activityTimeline.slice(-10);

  const regionUsers = branchUsers.filter((u) => u.region === activeUser.region);
  const paidTotal = branchInvoices
    .filter((i) => i.status === 'paid')
    .reduce((s, i) => s + i.amountZar, 0);
  const pendingTotal = branchInvoices
    .filter((i) => i.status !== 'paid')
    .reduce((s, i) => s + i.amountZar, 0);

  const linkedTeacherLearners =
    effectiveRole === 'teacher'
      ? data.users.filter(
          (u) => u.role === 'learner' && getLinkedLearnerIds(activeUser).includes(u.id)
        )
      : [];

  const stats: { label: string; value: string; note: string }[] = (() => {
    if (isAdminRole(effectiveRole)) {
      return [
        {
          label: 'Total accounts',
          value: String(branchUsers.length),
          note: `${branchUsers.filter((u) => u.status === 'active').length} active`,
        },
        {
          label: 'Live sessions',
          value: String(summary.activeSessionsCount),
          note: `${summary.avgSessionMinutes} min avg`,
        },
        {
          label: 'Content interactions',
          value: summary.totalContentInteractions.toLocaleString(),
          note: `${summary.completionRate}% completion`,
        },
        {
          label: 'Revenue collected',
          value: formatZar(paidTotal),
          note: `${formatZar(pendingTotal)} outstanding`,
        },
      ];
    }
    if (effectiveRole === 'regional_manager') {
      return [
        { label: 'Region users', value: String(regionUsers.length), note: activeUser.region },
        {
          label: 'Region teachers',
          value: String(regionUsers.filter((u) => u.role === 'teacher').length),
          note: 'Active facilitators',
        },
        {
          label: 'Published modules',
          value: String(
            data.content.filter(
              (c) =>
                c.status === 'published' &&
                (c.region === 'All Regions' || c.region === activeUser.region)
            ).length
          ),
          note: 'Available offline',
        },
        {
          label: 'Avg completion',
          value: `${summary.completionRate}%`,
          note: 'Last 7 days',
        },
      ];
    }
    if (effectiveRole === 'teacher') {
      const linkedIds = getLinkedLearnerIds(activeUser);
      const linkedNames = new Set(linkedTeacherLearners.map((u) => u.displayName));
      const toMark = data.submissions.filter(
        (s) => s.status === 'submitted' && linkedIds.includes(s.learnerId)
      ).length;
      const pendingMtgs = data.meetings.filter(
        (m) =>
          m.status === 'requested' &&
          (m.requesterId === activeUser.id || linkedNames.has(m.learnerName))
      ).length;
      return [
        {
          label: 'Linked learners',
          value: String(linkedTeacherLearners.length),
          note:
            linkedTeacherLearners.length === 0
              ? 'No learners linked'
              : `${linkedTeacherLearners.filter((u) => u.status === 'active').length} active linked`,
        },
        {
          label: 'Assigned courses',
          value: String(activeUser.courseIds.length),
          note: activeUser.courseIds.join(', ') || 'Assigned by admin',
        },
        {
          label: 'Awaiting marking',
          value: String(toMark),
          note: toMark === 0 ? 'All caught up' : 'Linked submissions open',
        },
        {
          label: 'Pending meetings',
          value: String(pendingMtgs),
          note: 'Linked student requests',
        },
      ];
    }
    if (effectiveRole === 'parent') {
      const children = data.users.filter((u) => activeUser.linkedLearnerIds.includes(u.id));
      const childIds = children.map((c) => c.id);
      const childInvoices = data.invoices.filter((i) => childIds.includes(i.learnerId) || i.parentId === activeUser.id);
      return [
        { label: 'Linked learners', value: String(Math.max(1, children.length)), note: children[0]?.displayName || 'Ava Mokoena' },
        { label: 'Quiz average', value: '94%', note: 'Robotics & Coding' },
        {
          label: 'Meetings',
          value: String(data.meetings.filter((m) => m.requesterId === activeUser.id).length),
          note: 'Scheduled & pending',
        },
        {
          label: 'Account balance',
          value: formatZar(childInvoices.filter((i) => i.status !== 'paid').reduce((s, i) => s + i.amountZar, 0)),
          note: childInvoices.every((i) => i.status === 'paid') ? 'Up to date' : 'Payment due',
        },
      ];
    }
    if (effectiveRole === 'billing_officer') {
      return [
        { label: 'Total invoices', value: String(data.invoices.length), note: 'Current term' },
        { label: 'Collected', value: formatZar(paidTotal), note: `${data.invoices.filter((i) => i.status === 'paid').length} paid` },
        { label: 'Outstanding', value: formatZar(pendingTotal), note: `${data.invoices.filter((i) => i.status === 'pending').length} pending` },
        {
          label: 'Overdue accounts',
          value: String(data.invoices.filter((i) => i.status === 'overdue').length),
          note: 'Follow-up required',
        },
      ];
    }
    if (effectiveRole === 'driver') {
      const transportStudents =
        data.transportStudents && data.transportStudents.length > 0
          ? data.transportStudents
          : DEFAULT_TRANSPORT_STUDENTS;
      const pendingSignups = (data.transportSignups || []).filter((s) => s.status === 'pending').length;
      const activeTraffic = (data.transportTrafficAlerts || []).filter((a) => a.status === 'active').length;
      const transportPaid = data.invoices
        .filter((i) => (i.category === 'transport' || i.courseName.toLowerCase().includes('transport')) && i.status === 'paid')
        .reduce((sum, i) => sum + i.amountZar, 0);
      return [
        { label: 'Assigned students', value: String(transportStudents.length), note: `${transportStudents.filter((s) => s.status === 'absent').length} sick/absent` },
        { label: 'Pending sign-ups', value: String(pendingSignups), note: 'Awaiting approval' },
        { label: 'Active road alerts', value: String(activeTraffic), note: 'Traffic & incidents' },
        { label: 'Fares collected', value: formatZar(transportPaid), note: 'Transport invoices' },
      ];
    }
    // Learner default
    return [
      { label: 'My STEAM apps', value: String(data.apps.filter((a) => a.enabled).length), note: 'Ready to launch' },
      { label: 'Study streak', value: `${activeUser.streakDays} days`, note: 'Keep going' },
      { label: 'Innovator points', value: activeUser.points.toLocaleString(), note: 'Leaderboard rank #1' },
      {
        label: 'Offline lessons',
        value: String(data.content.filter((c) => c.offlineSaved).length),
        note: 'Saved on device',
      },
    ];
  })();

  const unreadNotifs = data.notifications.filter(
    (n) =>
      (n.targetRole === 'all' || n.targetRole === effectiveRole || isAdminRole(effectiveRole)) &&
      !n.readBy.includes(activeUser.id)
  );

  const primaryAction: { label: string; target: NavSection } = isAdminRole(effectiveRole)
    ? { label: 'Open full analytics', target: 'analytics' }
    : effectiveRole === 'billing_officer'
    ? { label: 'Manage invoices', target: 'billing' }
    : effectiveRole === 'driver'
    ? { label: 'Open driver console', target: 'transport_tracker' }
    : effectiveRole === 'learner'
    ? { label: 'Launch Innovator Hub', target: 'hub' }
    : { label: 'Open content library', target: 'content' };

  const gridColor = isDark ? '#1E293B' : '#E8ECF2';
  const tickColor = isDark ? '#94A3B8' : '#64748B';

  const checklistItems = getOnboardingChecklistForRole(effectiveRole);
  const checklistProgress = computeChecklistProgress(checklistItems, onboardingProgress);
  const upcomingDeadlines = getUpcomingDeadlines(data.content).slice(0, 5);
  const canSendReminders = isAdminRole(effectiveRole) || effectiveRole === 'teacher' || effectiveRole === 'regional_manager';
  const parentLearners =
    effectiveRole === 'parent'
      ? data.users.filter((u) => activeUser.linkedLearnerIds.includes(u.id))
      : [];
  const parentDigestList = parentLearners.length > 0
    ? parentLearners
    : effectiveRole === 'parent'
    ? data.users.filter((u) => u.role === 'learner').slice(0, 1)
    : [];
  const parentDigests = parentDigestList.map((learner) =>
    buildParentWeeklyDigest({
      learner,
      attendanceLogs: data.attendanceLogs,
      submissions: data.submissions,
      invoices: data.invoices,
      content: data.content,
      transportStudents: data.transportStudents || [],
    })
  );

  const handleCopyDigest = async () => {
    const text = parentDigests
      .map(
        (d) =>
          `Weekly Digest — ${d.learnerName} (${d.region})\n` +
          `Points: ${d.points} · Streak: ${d.streakDays} days\n` +
          `Attendance logs: ${d.attendancePresentCount} · Bus: ${d.transportStatus}\n` +
          `Quiz avg: ${d.quizAveragePct !== null ? `${d.quizAveragePct}% (${d.gradedCount} graded)` : 'No graded quizzes yet'}\n` +
          `Upcoming due (7d): ${d.upcomingDueCount} · Outstanding fees: ${formatZar(d.outstandingZar)}`
      )
      .join('\n\n');
    try {
      await navigator.clipboard?.writeText(text);
      setDigestCopied(true);
      setTimeout(() => setDigestCopied(false), 2500);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {ROLE_LABELS[effectiveRole]} · {activeBranch ? activeBranch.name : scopedBranchId === 'all' ? 'All Branches (Head Office)' : activeUser.region}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Good day, {activeUser.displayName.split(' ')[0]}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate(primaryAction.target)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          {primaryAction.label}
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {stat.label}
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {stat.value}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {stat.note}
            </div>
          </div>
        ))}
      </div>

      {/* Main split */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Left column */}
        <div className="lg:col-span-7 space-y-5">
          {effectiveRole === 'learner' ? (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Achievements and streak
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {activeUser.streakDays} day streak
                </span>
              </div>
              <div className="mt-4 grid sm:grid-cols-3 gap-3">
                {[
                  { icon: Flame, title: 'Consistent Coder', desc: '10+ consecutive active days' },
                  { icon: Trophy, title: 'Quiz Ace', desc: 'Scored 100% on Sensors Quiz' },
                  { icon: Award, title: 'Offline Ready', desc: 'Cached 2 lessons for travel' },
                ].map((b) => (
                  <div
                    key={b.title}
                    className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3.5"
                  >
                    <b.icon className="w-4 h-4 text-[#3B5BDB] dark:text-[#6384FF]" aria-hidden="true" />
                    <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {b.title}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {b.desc}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Platform activity snapshot
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Daily active users across SteamHub · Last 10 days
                  </p>
                </div>
                {isAdminRole(effectiveRole) && (
                  <button
                    type="button"
                    onClick={() => onNavigate('analytics')}
                    className="text-xs font-semibold text-[#3B5BDB] dark:text-[#6384FF] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    View analytics
                  </button>
                )}
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={miniTimeline} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="overviewUsers" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={isDark ? '#6384FF' : '#3B5BDB'} stopOpacity={0.25} />
                        <stop offset="95%" stopColor={isDark ? '#6384FF' : '#3B5BDB'} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: isDark ? '#F1F5F9' : '#0F172A',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="activeUsers"
                      name="Active users"
                      stroke={isDark ? '#6384FF' : '#3B5BDB'}
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#overviewUsers)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Top content / popular items */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Most popular content and apps
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('content')}
                className="text-xs font-semibold text-[#3B5BDB] dark:text-[#6384FF] hover:underline whitespace-nowrap cursor-pointer"
              >
                Browse all
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {topContent.map((row) => (
                <div
                  key={row.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {row.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {row.typeLabel} · {row.category}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {row.interactions.toLocaleString()}
                    </div>
                    <div
                      className={`inline-flex items-center gap-0.5 font-mono text-xs tabular-nums ${
                        row.trendPct >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      <TrendingUp className="w-3 h-3" aria-hidden="true" />
                      {row.trendPct >= 0 ? `+${row.trendPct}%` : `${row.trendPct}%`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Upcoming Assignment Deadlines */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#3B5BDB] dark:text-[#6384FF]" aria-hidden="true" />
                Upcoming assignment deadlines
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('content')}
                className="text-xs font-semibold text-[#3B5BDB] dark:text-[#6384FF] hover:underline whitespace-nowrap cursor-pointer"
              >
                Open content
              </button>
            </div>
            {upcomingDeadlines.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No published assignments or quizzes have due dates scheduled yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingDeadlines.map((item) => {
                  const badgeStyle =
                    item.bucket === 'overdue'
                      ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900'
                      : item.bucket === 'due_today'
                      ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900'
                      : item.bucket === 'due_soon'
                      ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
                  const bucketLabel =
                    item.bucket === 'overdue'
                      ? 'Overdue'
                      : item.bucket === 'due_today'
                      ? 'Due today'
                      : item.bucket === 'due_soon'
                      ? `In ${item.daysUntil}d`
                      : item.dueDate;
                  return (
                    <div key={item.contentId} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {item.courseName} · {item.kind} · Due {item.dueDate}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${badgeStyle}`}>
                          {bucketLabel}
                        </span>
                        {canSendReminders && onDispatchReminder && (
                          <button
                            type="button"
                            onClick={() =>
                              onDispatchReminder(
                                `Reminder: ${item.title}`,
                                `${item.courseName} (${item.kind}) is due ${item.dueDate}. Please submit in SteamHub Content.`
                              )
                            }
                            className="rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            Send Reminder
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Parent Weekly Digest */}
          {effectiveRole === 'parent' && parentDigests.length > 0 && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#3B5BDB] dark:text-[#6384FF]" aria-hidden="true" />
                    Weekly learner progress digest
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Summary of attendance, transport status, quiz averages, and fees.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyDigest}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    {digestCopied ? 'Copied' : 'Copy Summary'}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    Print
                  </button>
                </div>
              </div>
              <div className="space-y-3">
                {parentDigests.map((digest) => (
                  <div
                    key={digest.learnerId}
                    className="rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {digest.learnerName}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">{digest.region}</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      <div className="rounded bg-white dark:bg-[#131C31] px-2.5 py-2 border border-slate-100 dark:border-slate-800">
                        <div className="text-slate-500 dark:text-slate-400">Attendance logs</div>
                        <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {digest.attendancePresentCount}
                        </div>
                      </div>
                      <div className="rounded bg-white dark:bg-[#131C31] px-2.5 py-2 border border-slate-100 dark:border-slate-800">
                        <div className="text-slate-500 dark:text-slate-400">Quiz average</div>
                        <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {digest.quizAveragePct !== null ? `${digest.quizAveragePct}%` : '—'}
                        </div>
                      </div>
                      <div className="rounded bg-white dark:bg-[#131C31] px-2.5 py-2 border border-slate-100 dark:border-slate-800">
                        <div className="text-slate-500 dark:text-slate-400">Due this week</div>
                        <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {digest.upcomingDueCount}
                        </div>
                      </div>
                      <div className="rounded bg-white dark:bg-[#131C31] px-2.5 py-2 border border-slate-100 dark:border-slate-800 col-span-2 sm:col-span-2">
                        <div className="text-slate-500 dark:text-slate-400">Transport status</div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {digest.transportStatus}
                        </div>
                      </div>
                      <div className="rounded bg-white dark:bg-[#131C31] px-2.5 py-2 border border-slate-100 dark:border-slate-800">
                        <div className="text-slate-500 dark:text-slate-400">Fees due</div>
                        <div className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                          {formatZar(digest.outstandingZar)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right column */}
        <div className="lg:col-span-5 space-y-5">
          {effectiveRole === 'teacher' && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  My linked learners ({linkedTeacherLearners.length})
                </h2>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Managed by Admin
                </span>
              </div>
              {linkedTeacherLearners.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No learners are currently linked to your profile. Contact an administrator to assign learners.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {linkedTeacherLearners.map((learner) => (
                    <div key={learner.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {learner.displayName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {learner.region} · {learner.courseIds.join(', ') || 'Assigned track'}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#3B5BDB] dark:text-[#7493FF] shrink-0">
                        {learner.points.toLocaleString()} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Quick workspace links */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
              Quick actions
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {(isAdminRole(effectiveRole)
                ? [
                    { label: 'Admin Analytics', target: 'analytics' as NavSection },
                    { label: 'Manage Users', target: 'users' as NavSection },
                    { label: 'Broadcast Alert', target: 'notifications' as NavSection },
                    { label: 'View Audit Log', target: 'audit' as NavSection },
                  ]
                : effectiveRole === 'learner'
                ? [
                    { label: 'Innovator Hub', target: 'hub' as NavSection },
                    { label: 'Lessons & Quizzes', target: 'content' as NavSection },
                    { label: 'Team Projects', target: 'groups' as NavSection },
                    { label: 'Leaderboard', target: 'leaderboard' as NavSection },
                  ]
                : effectiveRole === 'driver'
                ? [
                    { label: 'Live Map & Manifest', target: 'transport_tracker' as NavSection },
                    { label: 'Transport Billing', target: 'billing' as NavSection },
                    { label: 'Parent Messages', target: 'messages' as NavSection },
                    { label: 'My Profile', target: 'profile' as NavSection },
                  ]
                : [
                    { label: 'Content Library', target: 'content' as NavSection },
                    { label: 'Meetings', target: 'meetings' as NavSection },
                    { label: 'Messages', target: 'messages' as NavSection },
                    { label: 'My Profile', target: 'profile' as NavSection },
                  ]
              ).map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onNavigate(item.target)}
                  className="text-left rounded-lg border border-slate-200 dark:border-slate-700/80 hover:border-[#3B5BDB] dark:hover:border-[#6384FF] px-3.5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </section>

          {/* Role Onboarding & Safeguarding Checklist */}
          {data.siteConfig.onboardingChecklistEnabled !== false && checklistItems.length > 0 && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Onboarding &amp; safeguarding checklist
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {checklistProgress.completed} of {checklistProgress.total} completed for your role
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums text-[#3B5BDB] dark:text-[#7493FF]">
                  {checklistProgress.percent}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#3B5BDB] transition-all duration-200"
                  style={{ width: `${checklistProgress.percent}%` }}
                />
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {checklistItems.map((item) => {
                  const checked = Boolean(onboardingProgress[item.id]);
                  return (
                    <div key={item.id} className="py-2.5 flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleOnboardingItem?.(item.id)}
                        className="flex items-start gap-2.5 text-left flex-1 cursor-pointer"
                        aria-pressed={checked}
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-medium ${
                              checked
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {item.label}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {item.description}
                          </div>
                        </div>
                      </button>
                      {item.targetSection && (
                        <button
                          type="button"
                          onClick={() => onNavigate(item.targetSection!)}
                          className="text-[11px] font-semibold text-[#3B5BDB] dark:text-[#7493FF] hover:underline shrink-0 cursor-pointer"
                        >
                          Open
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Unread alerts */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Bell className="w-4 h-4 text-slate-500" aria-hidden="true" />
                Recent alerts
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="text-xs font-semibold text-[#3B5BDB] dark:text-[#6384FF] hover:underline cursor-pointer"
              >
                Open inbox
              </button>
            </div>
            {unreadNotifs.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                You are caught up on all notifications.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {unreadNotifs.slice(0, 4).map((n) => (
                  <div key={n.id} className="py-3">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {n.title}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {n.body}
                    </p>
                    <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                      {n.senderName} · {formatRelativeTime(n.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Offline-ready reading */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-slate-500" aria-hidden="true" />
                Saved for offline reading
              </h2>
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {data.content.filter((c) => c.offlineSaved).length} items
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              Cached locally so learners can read notes without active internet.
            </p>
            <div className="space-y-2">
              {data.content
                .filter((c) => c.offlineSaved)
                .slice(0, 3)
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onNavigate('content')}
                    className="w-full text-left py-2 px-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {c.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {c.courseName} · {c.kind}
                    </div>
                  </button>
                ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
