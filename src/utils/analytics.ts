import type {
  ActiveSession,
  ActivityPoint,
  ContentItem,
  RegionName,
  RoleKey,
  SteamApp,
  UserRecord,
} from '../types/steamhub';
import { ROLE_SHORT_LABELS } from './rbac';

export type TimeframeKey = '7d' | '14d' | '30d' | 'all';

export interface AnalyticsSummary {
  dailyActiveUsers: number;
  activeSessionsCount: number;
  avgSessionMinutes: number;
  totalContentInteractions: number;
  completionRate: number;
  dauDeltaPct: number;
  sessionDeltaPct: number;
}

export interface PopularContentRow {
  id: string;
  title: string;
  typeLabel: string;
  category: string;
  interactions: number;
  completions: number;
  completionRate: number;
  trendPct: number;
}

export interface RoleSessionBucket {
  role: RoleKey;
  label: string;
  active: number;
  idle: number;
  total: number;
}

export interface DeviceBucket {
  device: 'Desktop' | 'Mobile' | 'Tablet';
  count: number;
  sharePct: number;
}

export interface RegionalMetricRow {
  region: Exclude<RegionName, 'All Regions'>;
  users: number;
  activeSessions: number;
  contentViews: number;
  completionRate: number;
}

export function filterTimelineByRange(
  timeline: ActivityPoint[],
  range: TimeframeKey
): ActivityPoint[] {
  if (range === 'all') return timeline;
  const days = range === '7d' ? 7 : range === '14d' ? 14 : 30;
  return timeline.slice(-days);
}

export function computeAnalyticsSummary(
  timeline: ActivityPoint[],
  sessions: ActiveSession[],
  content: ContentItem[],
  apps: SteamApp[],
  range: TimeframeKey
): AnalyticsSummary {
  const sliced = filterTimelineByRange(timeline, range);
  const currentActive = sliced.length
    ? Math.round(sliced.reduce((sum, p) => sum + p.activeUsers, 0) / sliced.length)
    : 0;

  const mid = Math.max(1, Math.floor(sliced.length / 2));
  const firstHalf = sliced.slice(0, mid);
  const secondHalf = sliced.slice(mid);
  const firstAvgDau = firstHalf.length
    ? firstHalf.reduce((s, p) => s + p.activeUsers, 0) / firstHalf.length
    : 1;
  const secondAvgDau = secondHalf.length
    ? secondHalf.reduce((s, p) => s + p.activeUsers, 0) / secondHalf.length
    : firstAvgDau;
  const dauDeltaPct = Math.round(((secondAvgDau - firstAvgDau) / Math.max(1, firstAvgDau)) * 100);

  const firstAvgSess = firstHalf.length
    ? firstHalf.reduce((s, p) => s + p.sessions, 0) / firstHalf.length
    : 1;
  const secondAvgSess = secondHalf.length
    ? secondHalf.reduce((s, p) => s + p.sessions, 0) / secondHalf.length
    : firstAvgSess;
  const sessionDeltaPct = Math.round(((secondAvgSess - firstAvgSess) / Math.max(1, firstAvgSess)) * 100);

  const liveSessions = sessions.filter((s) => s.status !== 'revoked');
  const activeSessionsCount = sessions.filter((s) => s.status === 'active').length;
  const avgSessionMinutes = liveSessions.length
    ? Math.round(
        liveSessions.reduce((sum, s) => sum + s.durationMinutes, 0) / liveSessions.length
      )
    : 0;

  const contentViews = content.reduce((sum, c) => sum + c.views, 0);
  const contentCompletions = content.reduce((sum, c) => sum + c.completions, 0);
  const appLaunches = apps.reduce((sum, a) => sum + a.launchCount, 0);
  const completionRate = contentViews > 0 ? Math.round((contentCompletions / contentViews) * 100) : 0;

  return {
    dailyActiveUsers: currentActive,
    activeSessionsCount,
    avgSessionMinutes,
    totalContentInteractions: contentViews + appLaunches,
    completionRate,
    dauDeltaPct,
    sessionDeltaPct,
  };
}

export function buildContentPopularity(
  content: ContentItem[],
  apps: SteamApp[],
  filterType: 'all' | 'content' | 'apps' = 'all'
): PopularContentRow[] {
  const rows: PopularContentRow[] = [];

  if (filterType === 'all' || filterType === 'content') {
    for (const item of content) {
      rows.push({
        id: item.id,
        title: item.title,
        typeLabel: item.kind.charAt(0).toUpperCase() + item.kind.slice(1),
        category: item.courseName,
        interactions: item.views,
        completions: item.completions,
        completionRate: item.views > 0 ? Math.round((item.completions / item.views) * 100) : 0,
        trendPct: item.weeklyDelta,
      });
    }
  }

  if (filterType === 'all' || filterType === 'apps') {
    for (const app of apps) {
      rows.push({
        id: app.id,
        title: app.name,
        typeLabel: 'STEAM App',
        category: app.category,
        interactions: app.launchCount,
        completions: Math.round(app.launchCount * 0.72),
        completionRate: 72,
        trendPct: app.weeklyDelta,
      });
    }
  }

  return rows.sort((a, b) => b.interactions - a.interactions);
}

export function buildSessionsByRole(sessions: ActiveSession[]): RoleSessionBucket[] {
  const map = new Map<RoleKey, RoleSessionBucket>();
  for (const s of sessions) {
    if (s.status === 'revoked') continue;
    const entry = map.get(s.role) || {
      role: s.role,
      label: ROLE_SHORT_LABELS[s.role] || s.role,
      active: 0,
      idle: 0,
      total: 0,
    };
    if (s.status === 'active') entry.active += 1;
    else entry.idle += 1;
    entry.total += 1;
    map.set(s.role, entry);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

export function buildDeviceBreakdown(sessions: ActiveSession[]): DeviceBucket[] {
  const counts: Record<'Desktop' | 'Mobile' | 'Tablet', number> = {
    Desktop: 0,
    Mobile: 0,
    Tablet: 0,
  };
  let total = 0;
  for (const s of sessions) {
    if (s.status === 'revoked') continue;
    counts[s.device] = (counts[s.device] || 0) + 1;
    total += 1;
  }
  return (['Desktop', 'Mobile', 'Tablet'] as const).map((device) => ({
    device,
    count: counts[device],
    sharePct: total > 0 ? Math.round((counts[device] / total) * 100) : 0,
  }));
}

export function buildRegionalMetrics(
  users: UserRecord[],
  sessions: ActiveSession[],
  content: ContentItem[],
  availableRegions?: string[]
): RegionalMetricRow[] {
  const fallback: string[] = [
    'Gauteng North',
    'Limpopo',
    'Western Cape',
    'KwaZulu-Natal',
  ];
  const seen = new Set<string>();
  const regions: string[] = [];
  const push = (raw?: string) => {
    const r = String(raw || '').trim();
    if (!r || r === 'All Regions') return;
    const k = r.toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    regions.push(r);
  };
  for (const r of availableRegions && availableRegions.length > 0 ? availableRegions : fallback) {
    push(r);
  }
  for (const u of users) push(u.region);
  for (const s of sessions) push(s.region);
  for (const c of content) push(c.region);

  return regions.map((region) => {
    const regionUsers = users.filter((u) => u.region === region).length;
    const regionSessions = sessions.filter(
      (s) => s.region === region && s.status !== 'revoked'
    ).length;
    const regionContent = content.filter(
      (c) => c.region === region || c.region === 'All Regions'
    );
    const views = regionContent.reduce((sum, c) => sum + c.views, 0);
    const completions = regionContent.reduce((sum, c) => sum + c.completions, 0);
    return {
      region,
      users: regionUsers,
      activeSessions: regionSessions,
      contentViews: views,
      completionRate: views > 0 ? Math.round((completions / views) * 100) : 0,
    };
  });
}

export function toCsvString(headers: string[], rows: (string | number)[][]): string {
  const escapeCell = (value: string | number) => {
    const s = String(value ?? '');
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  return [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join(
    '\n'
  );
}
