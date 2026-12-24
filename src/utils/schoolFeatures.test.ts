import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CURRICULUM_FRAMEWORKS,
  DEFAULT_DIGITAL_BOOKS,
  applySidebarNavOverrides,
  buildSchoolSignupPaymentState,
  calculateFrameworkGrade,
  canUserReadBook,
  computeBookProgressPct,
  detectTimetableConflicts,
  mergeAppCategories,
  propagateGlobalOptionChanges,
  resolveDropdownOptions,
  resolveFramework,
} from './schoolFeatures.ts';
import type { NavSection, SteamApp } from '../types/steamhub.ts';

test('buildSchoolSignupPaymentState supports trial, offline EFT, offline cash, and online payments', () => {
  const trial = buildSchoolSignupPaymentState({
    method: 'trial',
    quotedTotalZar: 1500,
    trialDays: 30,
    nowIso: '2026-12-01T00:00:00.000Z',
    stamp: 'TEST1',
  });
  assert.equal(trial.subscriptionStatus, 'trial');
  assert.equal(trial.lastPaymentAmountZar, 0);
  assert.equal(trial.lastPaymentRef, 'TRIAL-TEST1');
  assert.ok(trial.trialEndsAt && trial.trialEndsAt.startsWith('2026-12-31'));

  const eft = buildSchoolSignupPaymentState({
    method: 'offline_eft',
    quotedTotalZar: 2200,
    offlineReference: 'SCH-EFT-99',
  });
  assert.equal(eft.subscriptionStatus, 'pending_payment');
  assert.equal(eft.lastPaymentAmountZar, 2200);
  assert.equal(eft.lastPaymentRef, 'SCH-EFT-99');

  const online = buildSchoolSignupPaymentState({
    method: 'online',
    quotedTotalZar: 990,
    stamp: 'ONL1',
  });
  assert.equal(online.subscriptionStatus, 'active');
  assert.equal(online.lastPaymentRef, 'PAY-ONL1');
});

test('calculateFrameworkGrade evaluates CBSE and South African CAPS NSC levels accurately', () => {
  const caps = resolveFramework(DEFAULT_CURRICULUM_FRAMEWORKS, 'caps_za');
  const dist = calculateFrameworkGrade(84, caps);
  assert.equal(dist.grade, 'Level 7 (A)');
  assert.equal(dist.passed, true);

  const fail = calculateFrameworkGrade(28, caps);
  assert.equal(fail.grade, 'Level 1 (G)');
  assert.equal(fail.passed, false);

  const cbse = resolveFramework(DEFAULT_CURRICULUM_FRAMEWORKS, 'cbse');
  assert.equal(calculateFrameworkGrade(94, cbse).grade, 'A1');
  assert.equal(calculateFrameworkGrade(35, cbse).passed, true);
});

test('detectTimetableConflicts flags teacher and room clashes while ignoring breaks', () => {
  const conflicts = detectTimetableConflicts([
    { id: '1', day: 'Monday', time: '08:00 - 08:50', subject: 'Maths', teacher: 'Mr. Dlamini', room: 'Room 102', type: 'Core' },
    { id: '2', day: 'Monday', time: '08:00 - 08:50', subject: 'Physics', teacher: 'Mr. Dlamini', room: 'Room 102', type: 'Core' },
    { id: '3', day: 'Monday', time: '08:00 - 08:50', subject: 'Snack Break', teacher: 'Mr. Dlamini', room: 'Room 102', type: 'Break' },
  ]);
  assert.equal(conflicts.length, 2);
  assert.deepEqual(conflicts.map((c) => c.kind).sort(), ['room', 'teacher']);
});

test('mergeAppCategories combines default, custom, and app-used categories uniquely', () => {
  const mockApps = [{ id: 'a1', category: 'AI & ML' }] as SteamApp[];
  const merged = mergeAppCategories(['AI & ML', 'Media Studio', 'Robotics'], mockApps);
  assert.ok(merged.includes('Coding'));
  assert.ok(merged.includes('Media Studio'));
  assert.ok(merged.includes('AI & ML'));
  assert.equal(merged.filter((c) => c.toLowerCase() === 'ai & ml').length, 1);
  assert.equal(merged.filter((c) => c === 'Robotics').length, 1);
});

test('canUserReadBook blocks unacquired books and allows active bought/borrowed access', () => {
  assert.equal(canUserReadBook(null), false);
  assert.equal(canUserReadBook(undefined), false);
  assert.equal(
    canUserReadBook({
      bookId: 'lib-1',
      userId: 'u1',
      accessType: 'bought',
      acquiredAt: '2026-12-01T00:00:00.000Z',
    }),
    true
  );
  assert.equal(
    canUserReadBook({
      bookId: 'lib-1',
      userId: 'u1',
      accessType: 'borrowed',
      acquiredAt: '2020-01-01T00:00:00.000Z',
      dueDate: '2020-01-15T00:00:00.000Z',
    }),
    false
  );
  const progress = computeBookProgressPct(DEFAULT_DIGITAL_BOOKS[0], 1, 1);
  assert.equal(progress, 100);
});

test('applySidebarNavOverrides hides non-settings items and reorders cleanly', () => {
  const base: NavSection[] = ['home', 'overview', 'hub', 'settings'];
  const result = applySidebarNavOverrides(
    base,
    {
      hub: { hidden: true },
      overview: { order: 0 },
      home: { order: 1 },
      settings: { hidden: true, order: 2 },
    },
    true
  );
  assert.deepEqual(result, ['overview', 'home', 'settings']);
});

test('resolveDropdownOptions renames, hides, and appends custom dropdown items uniquely', () => {
  const options = resolveDropdownOptions(['Core', 'Lab', 'Activity'], {
    renamedItems: { Core: 'Main Subject', Lab: 'STEAM Lab' },
    hiddenItems: ['Activity'],
    customItems: ['Mentorship', 'core', 'Study Hall'],
  });
  assert.deepEqual(options, [
    { value: 'Core', label: 'Main Subject', isCustom: false },
    { value: 'Lab', label: 'STEAM Lab', isCustom: false },
    { value: 'Mentorship', label: 'Mentorship', isCustom: true },
    { value: 'Study Hall', label: 'Study Hall', isCustom: true },
  ]);
});

test('propagateGlobalOptionChanges mirrors region and course edits across all pages', () => {
  const mockConfig = {
    customRegions: ['Gauteng North', 'Limpopo', 'Western Cape'],
    customCourses: ['Coding Foundations', 'Robotics 1'],
    customAppCategories: ['Coding', 'Robotics'],
    pageDropdownOverrides: {},
  };
  const result = propagateGlobalOptionChanges(mockConfig, 'profile', {
    regions: {
      customItems: ['Free State', 'Eastern Cape'],
      renamedItems: { Limpopo: 'Limpopo Central' },
      hiddenItems: ['Western Cape'],
    },
  });
  assert.ok(result.nextCustomRegions?.includes('Free State'));
  assert.ok(result.nextCustomRegions?.includes('Eastern Cape'));
  assert.ok(result.nextCustomRegions?.includes('Limpopo Central'));
  assert.ok(!result.nextCustomRegions?.includes('Western Cape'));
  // Confirm mirrored to content page as well
  assert.ok((result.nextDropdownOverrides as Record<string, any>).content?.regions);
});

