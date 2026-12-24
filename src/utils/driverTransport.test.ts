import test from 'node:test';
import assert from 'node:assert/strict';
import {
  approveTransportSignup,
  buildTransportInvoice,
  calculateFareInvoiceAmount,
  filterDriverTrafficAlerts,
  getStudentsWithoutTransport,
  rankRouteOptionsByDuration,
  summarizeDriverFinancials,
} from './driverTransport';
import type {
  TransportFarePlan,
  TransportSignupRequest,
  TransportStudentRecord,
  TransportTrafficAlert,
  UserRecord,
} from '../types/steamhub';

const samplePlan: TransportFarePlan = {
  id: 'fp-1',
  name: 'Morning & Afternoon Shuttle',
  routeName: 'Hatfield – Sunnyside Loop',
  tripType: 'round_trip',
  monthlyFeeZar: 800,
  termFeeZar: 2200,
  effectiveDate: '2027-01-10',
  active: true,
  updatedAt: '2026-12-24T08:00:00Z',
};

const sampleStudent: TransportStudentRecord = {
  id: 's-1',
  learnerId: 'u-learner-1',
  parentId: 'u-parent-1',
  parentName: 'Palesa Mokoena',
  name: 'Ava Mokoena',
  grade: 'Grade 6',
  address: '55 Sunnyside Ave',
  lat: -25.754,
  lng: 28.221,
  status: 'not_collected',
};

test('calculateFareInvoiceAmount handles monthly, term, and weekly periods', () => {
  assert.equal(calculateFareInvoiceAmount(samplePlan, 'monthly'), 800);
  assert.equal(calculateFareInvoiceAmount(samplePlan, 'term'), 2200);
  assert.equal(calculateFareInvoiceAmount(samplePlan, 'weekly'), 200);
});

test('buildTransportInvoice and summarizeDriverFinancials compute totals accurately', () => {
  const inv1 = buildTransportInvoice({
    student: sampleStudent,
    plan: samplePlan,
    period: 'monthly',
    dueDate: '2027-01-15',
    issuedBy: 'Sipho Baloyi',
  });
  assert.equal(inv1.category, 'transport');
  assert.equal(inv1.amountZar, 800);
  assert.equal(inv1.status, 'pending');
  assert.equal(inv1.parentId, 'u-parent-1');

  const inv2 = { ...inv1, id: 'inv-paid', status: 'paid' as const, amountZar: 1200 };
  const inv3 = { ...inv1, id: 'inv-over', status: 'overdue' as const, amountZar: 500 };
  const tuition = { ...inv1, id: 'inv-tuition', category: 'tuition' as const, courseName: 'Robotics 1', amountZar: 999 };

  const summary = summarizeDriverFinancials([inv1, inv2, inv3, tuition]);
  assert.equal(summary.totalInvoices, 3);
  assert.equal(summary.collectedZar, 1200);
  assert.equal(summary.pendingZar, 800);
  assert.equal(summary.overdueZar, 500);
  assert.equal(summary.overdueCount, 1);
});

test('approveTransportSignup adds student manifest entry and marks request approved', () => {
  const signup: TransportSignupRequest = {
    id: 'sig-1',
    learnerId: 'u-learner-2',
    learnerName: 'Liam Ndlovu',
    grade: 'Grade 8',
    parentName: 'Grace Ndlovu',
    pickupAddress: '20 Brooklyn Rd, Pretoria',
    preferredPlanId: 'fp-1',
    status: 'pending',
    createdAt: '2026-12-24T07:00:00Z',
  };
  const res = approveTransportSignup(signup, samplePlan, [sampleStudent], 'u-driver-1');
  assert.equal(res.updatedSignup.status, 'approved');
  assert.equal(res.newStudent.name, 'Liam Ndlovu');
  assert.equal(res.newStudent.assignedDriverId, 'u-driver-1');
  assert.equal(res.newStudent.farePlanId, 'fp-1');
  assert.equal(res.newStudent.status, 'not_collected');
});

test('filterDriverTrafficAlerts prioritizes active high-severity alerts first', () => {
  const alerts: TransportTrafficAlert[] = [
    {
      id: 'a1', kind: 'traffic', severity: 'low', title: 'Mild slowdown', roadName: 'Pretorius St',
      lat: -25.74, lng: 28.22, delayMinutes: 4, alternateRouteSummary: 'Use Francis Baard St',
      source: 'live_traffic', status: 'active', reportedBy: 'System', createdAt: '2026-12-24T07:10:00Z',
    },
    {
      id: 'a2', kind: 'accident', severity: 'high', title: 'Multi-car crash', roadName: 'Lynnwood Rd',
      lat: -25.75, lng: 28.24, delayMinutes: 18, alternateRouteSummary: 'Detour via Duncan St',
      source: 'driver_report', status: 'active', reportedBy: 'Sipho', createdAt: '2026-12-24T07:05:00Z',
    },
    {
      id: 'a3', kind: 'accident', severity: 'high', title: 'Cleared fender bender', roadName: 'Atterbury Rd',
      lat: -25.76, lng: 28.25, delayMinutes: 0, alternateRouteSummary: 'Normal flow',
      source: 'driver_report', status: 'resolved', reportedBy: 'Sipho', createdAt: '2026-12-24T06:00:00Z',
    },
  ];
  const sorted = filterDriverTrafficAlerts(alerts, 'all', true);
  assert.equal(sorted[0].id, 'a2');
  assert.equal(sorted[2].id, 'a3');
  const activeOnly = filterDriverTrafficAlerts(alerts, 'accident', false);
  assert.equal(activeOnly.length, 1);
  assert.equal(activeOnly[0].id, 'a2');
});

test('rankRouteOptionsByDuration highlights fastest alternate route and savings', () => {
  const ranked = rankRouteOptionsByDuration([
    { label: 'Via Lynnwood Rd', distanceMeters: 5200, durationMillis: 18 * 60000 },
    { label: 'Via Duncan St', distanceMeters: 5900, durationMillis: 11 * 60000 },
  ]);
  assert.equal(ranked[0].isFastest, false);
  assert.equal(ranked[1].isFastest, true);
  assert.equal(ranked[1].savingsMinutesVsFirst, 7);
});

test('getStudentsWithoutTransport excludes already assigned and pending learners', () => {
  const mkUser = (id: string, name: string): UserRecord => ({
    id, username: id, displayName: name, email: `${id}@x.com`, role: 'learner',
    status: 'active', region: 'Gauteng North', avatarEmoji: '🎒', points: 0, streakDays: 0,
    courseIds: [], appIds: [], linkedLearnerIds: [], lastActiveAt: '', createdAt: '',
  });
  const users = [
    mkUser('u-learner-1', 'Ava Mokoena'),
    mkUser('u-learner-2', 'Liam Ndlovu'),
    mkUser('u-learner-3', 'Mia Khumalo'),
  ];
  const pending: TransportSignupRequest[] = [{
    id: 'sig-2', learnerId: 'u-learner-2', learnerName: 'Liam Ndlovu', grade: 'G8',
    parentName: 'Parent', pickupAddress: 'Addr', status: 'pending', createdAt: '',
  }];
  const available = getStudentsWithoutTransport(users, [sampleStudent], pending);
  assert.deepEqual(available.map((u) => u.id), ['u-learner-3']);
});
