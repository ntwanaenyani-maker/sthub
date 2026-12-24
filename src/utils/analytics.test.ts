import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContentPopularity,
  buildDeviceBreakdown,
  buildSessionsByRole,
  computeAnalyticsSummary,
  filterTimelineByRange,
  toCsvString,
} from './analytics';
import type { ActiveSession, ActivityPoint, ContentItem, SteamApp } from '../types/steamhub';

const sampleTimeline: ActivityPoint[] = Array.from({ length: 14 }, (_, idx) => ({
  date: `Dec ${idx + 1}`,
  activeUsers: idx < 7 ? 100 : 140,
  sessions: idx < 7 ? 160 : 220,
  learners: 80,
  teachers: 12,
  contentViews: 300,
  completions: 200,
}));

const sampleSessions: ActiveSession[] = [
  {
    id: 's1',
    userId: 'u1',
    userName: 'Ava Mokoena',
    role: 'learner',
    region: 'Gauteng North',
    device: 'Desktop',
    browser: 'Chrome',
    currentView: 'Innovator Hub',
    status: 'active',
    durationMinutes: 40,
    startedAt: '',
    lastActiveAt: '',
  },
  {
    id: 's2',
    userId: 'u2',
    userName: 'Mr Dlamini',
    role: 'teacher',
    region: 'Limpopo',
    device: 'Mobile',
    browser: 'Safari',
    currentView: 'Content Library',
    status: 'idle',
    durationMinutes: 20,
    startedAt: '',
    lastActiveAt: '',
  },
  {
    id: 's3',
    userId: 'u3',
    userName: 'Revoked User',
    role: 'learner',
    region: 'Limpopo',
    device: 'Tablet',
    browser: 'Chrome',
    currentView: 'Overview',
    status: 'revoked',
    durationMinutes: 99,
    startedAt: '',
    lastActiveAt: '',
  },
];

const sampleContent: ContentItem[] = [
  {
    id: 'c1',
    title: 'Robotics Basics',
    kind: 'lesson',
    courseName: 'Robotics 1',
    region: 'All Regions',
    authorId: 't1',
    authorName: 'Mr Dlamini',
    summary: 'Intro',
    body: 'Body',
    status: 'published',
    views: 100,
    completions: 80,
    weeklyDelta: 12,
    updatedAt: '',
  },
];

const sampleApps: SteamApp[] = [
  {
    id: 'a1',
    name: 'Micro:bit',
    description: 'Code',
    category: 'Robotics',
    url: 'https://makecode.microbit.org/',
    enabled: true,
    launchCount: 250,
    weeklyDelta: 18,
    accentColor: '#3B5BDB',
    iconKey: 'cpu',
  },
];

test('filterTimelineByRange slices trailing days accurately', () => {
  assert.equal(filterTimelineByRange(sampleTimeline, '7d').length, 7);
  assert.equal(filterTimelineByRange(sampleTimeline, '14d').length, 14);
  assert.equal(filterTimelineByRange(sampleTimeline, 'all').length, 14);
});

test('computeAnalyticsSummary excludes revoked sessions and calculates deltas', () => {
  const summary = computeAnalyticsSummary(sampleTimeline, sampleSessions, sampleContent, sampleApps, '14d');
  assert.equal(summary.dailyActiveUsers, 120);
  assert.equal(summary.activeSessionsCount, 1);
  assert.equal(summary.avgSessionMinutes, 30);
  assert.equal(summary.totalContentInteractions, 350);
  assert.equal(summary.completionRate, 80);
  assert.equal(summary.dauDeltaPct, 40);
});

test('buildContentPopularity ranks highest interactions first', () => {
  const rows = buildContentPopularity(sampleContent, sampleApps, 'all');
  assert.equal(rows[0].title, 'Micro:bit');
  assert.equal(rows[1].title, 'Robotics Basics');
});

test('session role and device aggregations ignore revoked sessions', () => {
  const byRole = buildSessionsByRole(sampleSessions);
  assert.equal(byRole.reduce((s, r) => s + r.total, 0), 2);
  const byDevice = buildDeviceBreakdown(sampleSessions);
  assert.equal(byDevice.find((d) => d.device === 'Desktop')?.sharePct, 50);
  assert.equal(byDevice.find((d) => d.device === 'Tablet')?.count, 0);
});

test('toCsvString quotes cells containing commas and quotes', () => {
  const csv = toCsvString(['Name', 'Note'], [['Steam, "Hub"', 'OK']]);
  assert.equal(csv, 'Name,Note\n"Steam, ""Hub""",OK');
});
