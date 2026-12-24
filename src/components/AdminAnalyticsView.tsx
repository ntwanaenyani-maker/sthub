import React, { useMemo, useState } from 'react';
import {
  Download,
  Printer,
  Search,
  TrendingUp,
  TrendingDown,
  ShieldOff,
  RotateCcw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import type { AppStateData, RegionName } from '../types/steamhub';
import {
  buildContentPopularity,
  buildDeviceBreakdown,
  buildRegionalMetrics,
  buildSessionsByRole,
  computeAnalyticsSummary,
  filterTimelineByRange,
  toCsvString,
  type TimeframeKey,
} from '../utils/analytics';
import { ROLE_SHORT_LABELS, getAllAvailableRegions } from '../utils/rbac';
import { downloadCsvFile, formatRelativeTime } from '../utils/storage';

interface AdminAnalyticsViewProps {
  data: AppStateData;
  theme: 'light' | 'dark';
  onRevokeSession: (sessionId: string) => void;
  onRestoreSession: (sessionId: string) => void;
}

const TIMEFRAMES: { key: TimeframeKey; label: string }[] = [
  { key: '7d', label: '7 days' },
  { key: '14d', label: '14 days' },
  { key: '30d', label: '30 days' },
  { key: 'all', label: 'All' },
];

export const AdminAnalyticsView: React.FC<AdminAnalyticsViewProps> = ({
  data,
  theme,
  onRevokeSession,
  onRestoreSession,
}) => {
  const isDark = theme === 'dark';
  const availableRegions = useMemo(
    () => getAllAvailableRegions(data.siteConfig, data.branches),
    [data.siteConfig, data.branches]
  );
  const [range, setRange] = useState<TimeframeKey>('30d');
  const [regionFilter, setRegionFilter] = useState<RegionName>('All Regions');
  const [activityMetric, setActivityMetric] = useState<'overview' | 'roles'>('overview');
  const [contentFilter, setContentFilter] = useState<'all' | 'content' | 'apps'>('all');
  const [sessionQuery, setSessionQuery] = useState('');
  const [sessionStatusFilter, setSessionStatusFilter] = useState<'all' | 'active' | 'idle' | 'revoked'>('all');

  const scopedSessions = useMemo(
    () =>
      regionFilter === 'All Regions'
        ? data.sessions
        : data.sessions.filter((s) => s.region === regionFilter),
    [data.sessions, regionFilter]
  );

  const scopedContent = useMemo(
    () =>
      regionFilter === 'All Regions'
        ? data.content
        : data.content.filter((c) => c.region === 'All Regions' || c.region === regionFilter),
    [data.content, regionFilter]
  );

  const summary = useMemo(
    () => computeAnalyticsSummary(data.activityTimeline, scopedSessions, scopedContent, data.apps, range),
    [data.activityTimeline, scopedSessions, scopedContent, data.apps, range]
  );

  const timeline = useMemo(
    () => filterTimelineByRange(data.activityTimeline, range),
    [data.activityTimeline, range]
  );

  const popularityRows = useMemo(
    () => buildContentPopularity(scopedContent, data.apps, contentFilter),
    [scopedContent, data.apps, contentFilter]
  );

  const topChartPopularity = popularityRows.slice(0, 7).map((r) => ({
    name: r.title.length > 20 ? `${r.title.slice(0, 18)}…` : r.title,
    interactions: r.interactions,
    completions: r.completions,
  }));

  const sessionsByRole = useMemo(() => buildSessionsByRole(scopedSessions), [scopedSessions]);
  const deviceBreakdown = useMemo(() => buildDeviceBreakdown(scopedSessions), [scopedSessions]);
  const regionalMetrics = useMemo(
    () => buildRegionalMetrics(data.users, data.sessions, data.content, availableRegions),
    [data.users, data.sessions, data.content, availableRegions]
  );

  const visibleSessions = useMemo(() => {
    const q = sessionQuery.trim().toLowerCase();
    return scopedSessions.filter((s) => {
      if (sessionStatusFilter !== 'all' && s.status !== sessionStatusFilter) return false;
      if (!q) return true;
      return (
        s.userName.toLowerCase().includes(q) ||
        s.region.toLowerCase().includes(q) ||
        s.currentView.toLowerCase().includes(q) ||
        s.browser.toLowerCase().includes(q) ||
        ROLE_SHORT_LABELS[s.role].toLowerCase().includes(q)
      );
    });
  }, [scopedSessions, sessionQuery, sessionStatusFilter]);

  const handleExportCsv = () => {
    const headers = ['Title', 'Type', 'Category', 'Interactions', 'Completions', 'Completion %', 'Weekly Delta %'];
    const rows = popularityRows.map((r) => [
      r.title,
      r.typeLabel,
      r.category,
      r.interactions,
      r.completions,
      r.completionRate,
      r.trendPct,
    ]);
    downloadCsvFile(`steamhub-analytics-${range}.csv`, toCsvString(headers, rows));
  };

  const gridColor = isDark ? '#1E293B' : '#E8ECF2';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
    color: isDark ? '#F1F5F9' : '#0F172A',
  };

  return (
    <div className="space-y-6">
      {/* Page header & global filters */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Administration · Platform intelligence
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Analytics dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Monitor user activity, active sessions, and content popularity trends across regions.
          </p>
        </div>

        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2 shrink-0 no-print">
          <div
            role="group"
            aria-label="Analytics timeframe"
            className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] p-1"
          >
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.key}
                type="button"
                onClick={() => setRange(tf.key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  range === tf.key
                    ? 'bg-[#3B5BDB] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter analytics by region"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value as RegionName)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
          >
            <option value="All Regions">All regions</option>
            {availableRegions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Print
          </button>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Daily active users
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {summary.dailyActiveUsers}
          </div>
          <div
            className={`mt-1 inline-flex items-center gap-1 text-xs font-mono tabular-nums ${
              summary.dauDeltaPct >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {summary.dauDeltaPct >= 0 ? (
              <TrendingUp className="w-3 h-3" aria-hidden="true" />
            ) : (
              <TrendingDown className="w-3 h-3" aria-hidden="true" />
            )}
            {summary.dauDeltaPct >= 0 ? `+${summary.dauDeltaPct}%` : `${summary.dauDeltaPct}%`} vs prior
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active sessions
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {summary.activeSessionsCount}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {scopedSessions.filter((s) => s.status === 'idle').length} idle · {scopedSessions.filter((s) => s.status === 'revoked').length} revoked
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Avg session time
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {summary.avgSessionMinutes}m
          </div>
          <div className="mt-1 inline-flex items-center gap-1 text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            <TrendingUp className="w-3 h-3" aria-hidden="true" />
            {summary.sessionDeltaPct >= 0 ? `+${summary.sessionDeltaPct}%` : `${summary.sessionDeltaPct}%`} volume
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Content interactions
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {summary.totalContentInteractions.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Apps, lessons & quizzes
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Completion rate
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {summary.completionRate}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across published items
          </div>
        </div>
      </div>

      {/* Primary Charts Grid */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* User Activity Over Time */}
        <section className="min-w-0 lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                User activity trends
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Daily sessions and active accounts over the selected timeframe.
              </p>
            </div>
            <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1 self-start">
              <button
                type="button"
                onClick={() => setActivityMetric('overview')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  activityMetric === 'overview'
                    ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Users vs sessions
              </button>
              <button
                type="button"
                onClick={() => setActivityMetric('roles')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  activityMetric === 'roles'
                    ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Learners vs teachers
              </button>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeline} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradPrimary" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={isDark ? '#6384FF' : '#3B5BDB'} stopOpacity={0.28} />
                    <stop offset="95%" stopColor={isDark ? '#6384FF' : '#3B5BDB'} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradSecondary" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0D9488" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0D9488" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={18} />
                <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                {activityMetric === 'overview' ? (
                  <>
                    <Area
                      type="monotone"
                      dataKey="sessions"
                      name="Sessions"
                      stroke="#0D9488"
                      strokeWidth={2}
                      fill="url(#gradSecondary)"
                    />
                    <Area
                      type="monotone"
                      dataKey="activeUsers"
                      name="Active users"
                      stroke={isDark ? '#6384FF' : '#3B5BDB'}
                      strokeWidth={2}
                      fill="url(#gradPrimary)"
                    />
                  </>
                ) : (
                  <>
                    <Area
                      type="monotone"
                      dataKey="learners"
                      name="Learners"
                      stroke={isDark ? '#6384FF' : '#3B5BDB'}
                      strokeWidth={2}
                      fill="url(#gradPrimary)"
                    />
                    <Area
                      type="monotone"
                      dataKey="teachers"
                      name="Teachers"
                      stroke="#D97706"
                      strokeWidth={2}
                      fill="url(#gradSecondary)"
                    />
                  </>
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Sessions by Role & Device */}
        <section className="min-w-0 lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Sessions by role
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-3">
              Active vs idle connections right now.
            </p>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sessionsByRole} layout="vertical" margin={{ top: 0, right: 12, left: 6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="label" width={96} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="active" name="Active" stackId="a" fill={isDark ? '#6384FF' : '#3B5BDB'} radius={[0, 0, 0, 0]} />
                  <Bar dataKey="idle" name="Idle" stackId="a" fill={isDark ? '#475569' : '#CBD5E1'} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Device breakdown
            </h3>
            <div className="space-y-2.5">
              {deviceBreakdown.map((d) => (
                <div key={d.device}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">{d.device}</span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {d.count} · {d.sharePct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#3B5BDB] dark:bg-[#6384FF]"
                      style={{ width: `${d.sharePct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Content Popularity Trends */}
      <section className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Content popularity trends
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Compare launches, lesson views, completions, and weekly momentum.
            </p>
          </div>
          <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1 self-start">
            {([
              { id: 'all', label: 'All items' },
              { id: 'apps', label: 'STEAM apps' },
              { id: 'content', label: 'Lessons & quizzes' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setContentFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  contentFilter === tab.id
                    ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-64 w-full mb-6">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={topChartPopularity} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="name" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="interactions" name="Views / Launches" fill={isDark ? '#6384FF' : '#3B5BDB'} radius={[4, 4, 0, 0]} />
              <Bar dataKey="completions" name="Completions" fill="#0D9488" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4">Title</th>
                <th className="py-2.5 pr-4">Type</th>
                <th className="py-2.5 pr-4">Category</th>
                <th className="py-2.5 pr-4 text-right">Interactions</th>
                <th className="py-2.5 pr-4 text-right">Completions</th>
                <th className="py-2.5 pr-4 text-right">Rate</th>
                <th className="py-2.5 text-right">7d trend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {popularityRows.slice(0, 10).map((row) => (
                <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {row.title}
                  </td>
                  <td className="py-2.5 pr-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {row.typeLabel}
                  </td>
                  <td className="py-2.5 pr-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {row.category}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {row.interactions.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {row.completions.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {row.completionRate}%
                  </td>
                  <td
                    className={`py-2.5 text-right font-mono text-xs font-medium tabular-nums whitespace-nowrap ${
                      row.trendPct >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {row.trendPct >= 0 ? `+${row.trendPct}%` : `${row.trendPct}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Active Sessions & Regional Engagement */}
      <div className="grid lg:grid-cols-12 gap-5">
        <section className="min-w-0 lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Active sessions monitor
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Inspect live device sessions and revoke suspicious access instantly.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 no-print">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  value={sessionQuery}
                  onChange={(e) => setSessionQuery(e.target.value)}
                  placeholder="Search sessions…"
                  aria-label="Search active sessions"
                  className="pl-8 pr-3 py-1.5 w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                />
              </div>
              <select
                aria-label="Filter sessions by status"
                value={sessionStatusFilter}
                onChange={(e) => setSessionStatusFilter(e.target.value as 'all' | 'active' | 'idle' | 'revoked')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="idle">Idle</option>
                <option value="revoked">Revoked</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3">User</th>
                  <th className="py-2.5 pr-3">Role</th>
                  <th className="py-2.5 pr-3">Device</th>
                  <th className="py-2.5 pr-3">Current view</th>
                  <th className="py-2.5 pr-3 text-right">Duration</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right no-print">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {visibleSessions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                      No sessions match your current filter.
                    </td>
                  </tr>
                ) : (
                  visibleSessions.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{s.userName}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {s.region} · {formatRelativeTime(s.lastActiveAt)}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {ROLE_SHORT_LABELS[s.role]}
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {s.device} · {s.browser}
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {s.currentView}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {s.durationMinutes}m
                      </td>
                      <td className="py-2.5 pr-3 text-xs font-semibold whitespace-nowrap">
                        <span
                          className={
                            s.status === 'active'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : s.status === 'idle'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-red-600 dark:text-red-400'
                          }
                        >
                          {s.status.charAt(0).toUpperCase() + s.status.slice(1)}
                        </span>
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap no-print">
                        {s.status !== 'revoked' ? (
                          <button
                            type="button"
                            onClick={() => onRevokeSession(s.id)}
                            aria-label={`Revoke session for ${s.userName}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                          >
                            <ShieldOff className="w-3.5 h-3.5" aria-hidden="true" />
                            Revoke
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onRestoreSession(s.id)}
                            aria-label={`Restore session for ${s.userName}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B5BDB] dark:text-[#6384FF] hover:underline cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            Restore
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Regional Adoption */}
        <section className="min-w-0 lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Regional adoption
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
            Accounts, live sessions, and module completion per hub.
          </p>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {regionalMetrics.map((reg) => (
              <div key={reg.region} className="py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {reg.region}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    {reg.completionRate}% done
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {reg.users} {reg.users === 1 ? 'user' : 'users'} · {reg.activeSessions} {reg.activeSessions === 1 ? 'session' : 'sessions'} · {reg.contentViews.toLocaleString()} views
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0D9488]"
                    style={{ width: `${reg.completionRate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
