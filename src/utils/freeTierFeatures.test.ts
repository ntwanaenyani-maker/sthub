import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildParentWeeklyDigest,
  computeChecklistProgress,
  estimateEtaMinutes,
  findApproachingStudents,
  getOnboardingChecklistForRole,
  getStudentInitials,
  getUpcomingDeadlines,
  haversineDistanceKm,
  isWithinQuietHours,
  sanitizeSubdomainSlug,
  shouldShowStudentAvatarOnMap,
} from './freeTierFeatures';
import type { ContentItem, TransportStudentRecord, UserRecord } from '../types/steamhub';

test('haversineDistanceKm and findApproachingStudents detect students within geofence', () => {
  const driver = { lat: -25.7479, lng: 28.2293 };
  const students: TransportStudentRecord[] = [
    { id: 's-near', name: 'Near Student', grade: 'G8', address: 'A', lat: -25.7485, lng: 28.2305, status: 'not_collected' },
    { id: 's-done', name: 'Collected Student', grade: 'G8', address: 'B', lat: -25.7480, lng: 28.2294, status: 'collected' },
    { id: 's-far', name: 'Far Student', grade: 'G9', address: 'C', lat: -25.8100, lng: 28.3100, status: 'not_collected' },
  ];

  const distNear = haversineDistanceKm(driver.lat, driver.lng, students[0].lat, students[0].lng);
  assert.ok(distNear > 0 && distNear < 0.5);
  assert.ok(estimateEtaMinutes(2.0, 24) === 5);

  const approaching = findApproachingStudents(driver, students, 2.0, 24);
  assert.equal(approaching.length, 1);
  assert.equal(approaching[0].studentId, 's-near');
});

test('isWithinQuietHours handles same-day and overnight windows accurately', () => {
  assert.equal(isWithinQuietHours('21:30', '20:00', '06:00'), true);
  assert.equal(isWithinQuietHours('05:15', '20:00', '06:00'), true);
  assert.equal(isWithinQuietHours('12:00', '20:00', '06:00'), false);
  assert.equal(isWithinQuietHours('10:00', '09:00', '11:00'), true);
  assert.equal(isWithinQuietHours('11:00', '09:00', '11:00'), false);
  assert.equal(isWithinQuietHours('invalid', '20:00', '06:00'), false);
});

test('sanitizeSubdomainSlug normalizes branch subdomain labels', () => {
  assert.equal(sanitizeSubdomainSlug('  Pretoria North Campus! '), 'pretoria-north-campus');
  assert.equal(sanitizeSubdomainSlug('---Cape_Town--02---'), 'cape-town-02');
});

test('getUpcomingDeadlines buckets overdue, today, due soon, and upcoming items', () => {
  const ref = new Date(2026, 11, 24); // 2026-12-24
  const items: ContentItem[] = [
    { id: 'c1', title: 'Overdue HW', kind: 'homework', courseName: 'Math', region: 'All Regions', authorId: 't1', authorName: 'T', summary: '', body: '', dueDate: '2026-12-22', status: 'published', views: 0, completions: 0, weeklyDelta: 0, updatedAt: '' },
    { id: 'c2', title: 'Today Quiz', kind: 'quiz', courseName: 'Code', region: 'All Regions', authorId: 't1', authorName: 'T', summary: '', body: '', dueDate: '2026-12-24', status: 'published', views: 0, completions: 0, weeklyDelta: 0, updatedAt: '' },
    { id: 'c3', title: 'Soon HW', kind: 'homework', courseName: 'Rob', region: 'All Regions', authorId: 't1', authorName: 'T', summary: '', body: '', dueDate: '2026-12-26', status: 'published', views: 0, completions: 0, weeklyDelta: 0, updatedAt: '' },
    { id: 'c4', title: 'Later HW', kind: 'homework', courseName: 'Sci', region: 'All Regions', authorId: 't1', authorName: 'T', summary: '', body: '', dueDate: '2027-01-05', status: 'published', views: 0, completions: 0, weeklyDelta: 0, updatedAt: '' },
    { id: 'c5', title: 'Draft Ignored', kind: 'homework', courseName: 'Sci', region: 'All Regions', authorId: 't1', authorName: 'T', summary: '', body: '', dueDate: '2026-12-24', status: 'draft', views: 0, completions: 0, weeklyDelta: 0, updatedAt: '' },
  ];
  const result = getUpcomingDeadlines(items, ref);
  assert.deepEqual(
    result.map((r) => [r.contentId, r.bucket]),
    [
      ['c1', 'overdue'],
      ['c2', 'due_today'],
      ['c3', 'due_soon'],
      ['c4', 'upcoming'],
    ]
  );
});

test('buildParentWeeklyDigest aggregates child metrics and onboarding progress calculates %', () => {
  const learner: UserRecord = {
    id: 'l-1',
    username: 'ava',
    displayName: 'Ava Mokoena',
    email: 'ava@example.com',
    role: 'learner',
    status: 'active',
    region: 'Gauteng North',
    avatarEmoji: '⭐',
    courseIds: [],
    appIds: [],
    linkedLearnerIds: [],
    points: 420,
    streakDays: 6,
    lastActiveAt: '',
    createdAt: '',
  };
  const digest = buildParentWeeklyDigest({
    learner,
    attendanceLogs: [{ id: 'a1', userId: 'l-1', userName: 'Ava Mokoena', role: 'learner', branchId: 'br-gn', method: 'qr', status: 'present', recordedAt: '' } as never],
    submissions: [{ id: 'sub1', contentId: 'c1', contentTitle: 'Quiz', learnerId: 'l-1', learnerName: 'Ava Mokoena', score: 18, maxScore: 20, submittedAt: '', status: 'graded' }],
    invoices: [{ id: 'i1', accountCode: 'S1', learnerId: 'l-1', learnerName: 'Ava Mokoena', courseName: 'Robotics', amountZar: 650, status: 'pending', dueDate: '2026-12-30' }],
    content: [],
    transportStudents: [{ id: 't1', name: 'Ava Mokoena', grade: 'G6', address: 'X', lat: -25.7, lng: 28.2, status: 'absent' }],
  });
  assert.equal(digest.quizAveragePct, 90);
  assert.equal(digest.outstandingZar, 650);
  assert.equal(digest.attendancePresentCount, 1);
  assert.equal(digest.transportStatus, 'Sick / Absent (stays home)');

  const checklist = getOnboardingChecklistForRole('teacher');
  const prog = computeChecklistProgress(checklist, { [checklist[0].id]: true });
  assert.equal(prog.completed, 1);
  assert.equal(prog.total, checklist.length);
  assert.equal(prog.percent, Math.round((1 / checklist.length) * 100));
});

test('shouldShowStudentAvatarOnMap hides collected students and keeps dropped off or sick students home', () => {
  assert.equal(shouldShowStudentAvatarOnMap('created'), true);
  assert.equal(shouldShowStudentAvatarOnMap('not_collected'), true);
  assert.equal(shouldShowStudentAvatarOnMap('collected'), false);
  assert.equal(shouldShowStudentAvatarOnMap('dropped_off'), true);
  assert.equal(shouldShowStudentAvatarOnMap('absent'), true);

  assert.equal(getStudentInitials('Ava Mokoena'), 'AM');
  assert.equal(getStudentInitials('Zola'), 'ZO');
  assert.equal(getStudentInitials(''), 'ST');
});
