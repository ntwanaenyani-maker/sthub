import type {
  InvoiceRecord,
  TransportFarePlan,
  TransportSignupRequest,
  TransportStudentRecord,
  TransportTrafficAlert,
  UserRecord,
} from '../types/steamhub';

export type TransportBillingPeriod = 'monthly' | 'term' | 'weekly';

/** Calculate invoice amount in ZAR based on a transport fare plan and billing period. */
export function calculateFareInvoiceAmount(
  plan: Pick<TransportFarePlan, 'monthlyFeeZar' | 'termFeeZar'>,
  period: TransportBillingPeriod
): number {
  const monthly = Math.max(0, Number(plan.monthlyFeeZar) || 0);
  const term = Math.max(0, Number(plan.termFeeZar) || monthly * 3);
  if (period === 'term') return Math.round(term);
  if (period === 'weekly') return Math.round(monthly / 4);
  return Math.round(monthly);
}

/** Construct a transport invoice record for a student/client. */
export function buildTransportInvoice(params: {
  student: TransportStudentRecord;
  plan?: TransportFarePlan;
  period: TransportBillingPeriod;
  customAmountZar?: number;
  dueDate: string;
  issuedBy: string;
  notes?: string;
}): InvoiceRecord {
  const { student, plan, period, customAmountZar, dueDate, issuedBy, notes } = params;
  const amountZar =
    typeof customAmountZar === 'number' && Number.isFinite(customAmountZar) && customAmountZar > 0
      ? Math.round(customAmountZar)
      : plan
      ? calculateFareInvoiceAmount(plan, period)
      : 650;

  const periodLabel = period === 'term' ? 'Term' : period === 'weekly' ? 'Weekly' : 'Monthly';
  const suffix = Math.floor(1000 + Math.random() * 9000);

  return {
    id: `inv-tr-${Date.now().toString(36)}-${suffix}`,
    accountCode: `TR-${student.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'BUS'}`,
    learnerId: student.learnerId || student.id,
    learnerName: student.name,
    parentId: student.parentId,
    branchId: student.branchId,
    courseName: plan ? `Transport · ${plan.name} (${periodLabel})` : `School Transport (${periodLabel})`,
    amountZar,
    status: 'pending',
    dueDate,
    category: 'transport',
    farePlanId: plan?.id,
    issuedBy,
    notes: notes?.trim() || undefined,
  };
}

/** Summarize collected, pending, and overdue ZAR totals for transport invoices. */
export function summarizeDriverFinancials(invoices: InvoiceRecord[]): {
  totalInvoices: number;
  collectedZar: number;
  pendingZar: number;
  overdueZar: number;
  overdueCount: number;
} {
  const transportInvoices = invoices.filter(
    (inv) => inv.category === 'transport' || inv.courseName.toLowerCase().includes('transport')
  );
  let collectedZar = 0;
  let pendingZar = 0;
  let overdueZar = 0;
  let overdueCount = 0;

  for (const inv of transportInvoices) {
    if (inv.status === 'paid') collectedZar += inv.amountZar;
    else if (inv.status === 'overdue') {
      overdueZar += inv.amountZar;
      overdueCount += 1;
    } else {
      pendingZar += inv.amountZar;
    }
  }

  return {
    totalInvoices: transportInvoices.length,
    collectedZar,
    pendingZar,
    overdueZar,
    overdueCount,
  };
}

/**
 * Approve a student/parent transport signup request:
 * creates a manifest TransportStudentRecord with deterministic Pretoria-area coordinates
 * offset from existing stops so markers do not overlap.
 */
export function approveTransportSignup(
  signup: TransportSignupRequest,
  plan: TransportFarePlan | undefined,
  existingStudents: TransportStudentRecord[],
  driverId?: string
): {
  updatedSignup: TransportSignupRequest;
  newStudent: TransportStudentRecord;
} {
  const offsetIndex = existingStudents.length + 1;
  const latOffset = ((offsetIndex % 5) - 2) * 0.0042;
  const lngOffset = (((offsetIndex * 3) % 5) - 2) * 0.0048;

  const newStudent: TransportStudentRecord = {
    id: `s-${Date.now().toString(36)}-${offsetIndex}`,
    learnerId: signup.learnerId,
    parentId: signup.parentId,
    parentName: signup.parentName,
    name: signup.learnerName,
    grade: signup.grade,
    address: signup.pickupAddress,
    lat: Number((-25.7479 + latOffset).toFixed(5)),
    lng: Number((28.2293 + lngOffset).toFixed(5)),
    assignedDriverId: driverId,
    farePlanId: plan?.id || signup.preferredPlanId,
    billingStatus: 'pending',
    avatarEmoji: '🎒',
    status: 'not_collected',
    lastUpdatedAt: new Date().toISOString(),
  };

  return {
    updatedSignup: { ...signup, status: 'approved' },
    newStudent,
  };
}

/** Filter and sort traffic/accident/route alerts: active first, highest severity first, newest first. */
export function filterDriverTrafficAlerts(
  alerts: TransportTrafficAlert[],
  kindFilter: 'all' | TransportTrafficAlert['kind'] = 'all',
  includeResolved = true
): TransportTrafficAlert[] {
  const severityRank: Record<TransportTrafficAlert['severity'], number> = {
    high: 3,
    moderate: 2,
    low: 1,
  };
  return alerts
    .filter((a) => (kindFilter === 'all' ? true : a.kind === kindFilter))
    .filter((a) => (includeResolved ? true : a.status === 'active'))
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
      const sevDiff = severityRank[b.severity] - severityRank[a.severity];
      if (sevDiff !== 0) return sevDiff;
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
}

export interface ComputedRouteOption {
  index: number;
  label: string;
  distanceKm: number;
  durationMinutes: number;
  savingsMinutesVsFirst: number;
  isFastest: boolean;
}

/** Rank computed route options by duration and compute time saved versus the first option. */
export function rankRouteOptionsByDuration(
  routes: Array<{ label?: string; distanceMeters: number; durationMillis: number }>
): ComputedRouteOption[] {
  if (routes.length === 0) return [];
  const enriched = routes.map((r, index) => ({
    index,
    label: r.label || (index === 0 ? 'Primary Route' : `Alternative Route ${index}`),
    distanceMeters: r.distanceMeters,
    distanceKm: Number((r.distanceMeters / 1000).toFixed(1)),
    durationMinutes: Math.max(1, Math.round(r.durationMillis / 60000)),
  }));
  const baseMinutes = enriched[0].durationMinutes;
  const best = [...enriched].sort((a, b) =>
    a.durationMinutes !== b.durationMinutes
      ? a.durationMinutes - b.durationMinutes
      : a.distanceMeters - b.distanceMeters
  )[0];

  return enriched.map((r) => ({
    index: r.index,
    label: r.label,
    distanceKm: r.distanceKm,
    durationMinutes: r.durationMinutes,
    savingsMinutesVsFirst: Math.max(0, baseMinutes - r.durationMinutes),
    isFastest: r.index === best.index,
  }));
}

/** Return learners who are not yet assigned to the bus manifest or pending approval. */
export function getStudentsWithoutTransport(
  allUsers: UserRecord[],
  transportStudents: TransportStudentRecord[],
  signups: TransportSignupRequest[]
): UserRecord[] {
  const activeNames = new Set(transportStudents.map((s) => s.name.trim().toLowerCase()));
  const activeIds = new Set(transportStudents.map((s) => s.learnerId).filter(Boolean) as string[]);
  const pendingNames = new Set(
    signups
      .filter((r) => r.status === 'pending')
      .map((r) => r.learnerName.trim().toLowerCase())
  );
  const pendingIds = new Set(
    signups
      .filter((r) => r.status === 'pending')
      .map((r) => r.learnerId)
      .filter(Boolean) as string[]
  );

  return allUsers.filter(
    (u) =>
      u.role === 'learner' &&
      !activeIds.has(u.id) &&
      !activeNames.has(u.displayName.trim().toLowerCase()) &&
      !pendingIds.has(u.id) &&
      !pendingNames.has(u.displayName.trim().toLowerCase())
  );
}
