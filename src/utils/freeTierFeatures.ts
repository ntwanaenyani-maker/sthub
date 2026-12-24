import type {
  ContentItem,
  InvoiceRecord,
  QrAttendanceRecord,
  RoleKey,
  SubmissionRecord,
  TransportStudentRecord,
  UserRecord,
} from '../types/steamhub';

/** Great-circle distance in kilometers between two GPS coordinates. */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/** Estimate arrival minutes assuming urban school bus speed (default 24 km/h). */
export function estimateEtaMinutes(distanceKm: number, avgSpeedKmh = 24): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 0;
  const speed = avgSpeedKmh > 0 ? avgSpeedKmh : 24;
  return Math.max(1, Math.round((distanceKm / speed) * 60));
}

export interface GeofenceAlertMatch {
  studentId: string;
  studentName: string;
  distanceKm: number;
  etaMinutes: number;
}

/** Returns pending/created students within the proximity radius (default 2 km / ~5 min). */
export function findApproachingStudents(
  driverPos: { lat: number; lng: number },
  students: TransportStudentRecord[],
  thresholdKm = 2.0,
  avgSpeedKmh = 24
): GeofenceAlertMatch[] {
  return students
    .filter((s) => s.status === 'not_collected' || s.status === 'created')
    .map((s) => {
      const distanceKm = haversineDistanceKm(driverPos.lat, driverPos.lng, s.lat, s.lng);
      return {
        studentId: s.id,
        studentName: s.name,
        distanceKm: Number(distanceKm.toFixed(2)),
        etaMinutes: estimateEtaMinutes(distanceKm, avgSpeedKmh),
      };
    })
    .filter((m) => m.distanceKm <= thresholdKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

/**
 * Student avatar visibility rule on Loctransie live map:
 * - Collected (onboard bus): hidden (disappears from home location)
 * - Dropped off home, awaiting pickup, created, or absent/sick: visible at home location
 */
export function shouldShowStudentAvatarOnMap(
  status: TransportStudentRecord['status']
): boolean {
  return status !== 'collected';
}

/** Extract 1-2 character initials from a student's full name for avatar fallback. */
export function getStudentInitials(name: string): string {
  const parts = (name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Normalize a branch subdomain slug into DNS-safe lowercase characters. */
export function sanitizeSubdomainSlug(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
}

/** Check whether HH:MM time falls inside [startHHMM, endHHMM), supporting overnight wrap-around. */
export function isWithinQuietHours(
  nowHHMM: string,
  startHHMM: string,
  endHHMM: string
): boolean {
  const parse = (v: string): number | null => {
    const m = /^(\d{1,2}):(\d{2})$/.exec((v || '').trim());
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  };
  const now = parse(nowHHMM);
  const start = parse(startHHMM);
  const end = parse(endHHMM);
  if (now === null || start === null || end === null || start === end) return false;
  if (start < end) {
    return now >= start && now < end;
  }
  // Overnight window (e.g., 20:00 -> 06:00)
  return now >= start || now < end;
}

export type DeadlineBucket = 'overdue' | 'due_today' | 'due_soon' | 'upcoming';

export interface UpcomingDeadlineItem {
  contentId: string;
  title: string;
  courseName: string;
  kind: ContentItem['kind'];
  dueDate: string;
  daysUntil: number;
  bucket: DeadlineBucket;
}

/** Collect published homework/quiz/lesson items with due dates and bucket them relative to refDate. */
export function getUpcomingDeadlines(
  content: ContentItem[],
  refDate: Date = new Date()
): UpcomingDeadlineItem[] {
  const startOfToday = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate()).getTime();
  const msPerDay = 86_400_000;

  return content
    .filter((c) => c.status === 'published' && Boolean(c.dueDate))
    .map((c) => {
      const dueRaw = c.dueDate!;
      const parts = dueRaw.slice(0, 10).split('-').map(Number);
      const dueMs =
        parts.length === 3 && parts.every((n) => Number.isFinite(n))
          ? new Date(parts[0], parts[1] - 1, parts[2]).getTime()
          : Date.parse(dueRaw);
      const daysUntil = Number.isNaN(dueMs) ? 99 : Math.round((dueMs - startOfToday) / msPerDay);
      let bucket: DeadlineBucket = 'upcoming';
      if (daysUntil < 0) bucket = 'overdue';
      else if (daysUntil === 0) bucket = 'due_today';
      else if (daysUntil <= 3) bucket = 'due_soon';
      return {
        contentId: c.id,
        title: c.title,
        courseName: c.courseName,
        kind: c.kind,
        dueDate: dueRaw.slice(0, 10),
        daysUntil,
        bucket,
      };
    })
    .sort((a, b) => a.daysUntil - b.daysUntil);
}

export interface ParentChildDigest {
  learnerId: string;
  learnerName: string;
  region: string;
  points: number;
  streakDays: number;
  attendancePresentCount: number;
  transportStatus: string;
  gradedCount: number;
  quizAveragePct: number | null;
  outstandingZar: number;
  upcomingDueCount: number;
}

export function buildParentWeeklyDigest(params: {
  learner: UserRecord;
  attendanceLogs: QrAttendanceRecord[];
  submissions: SubmissionRecord[];
  invoices: InvoiceRecord[];
  content: ContentItem[];
  transportStudents: TransportStudentRecord[];
  refDate?: Date;
}): ParentChildDigest {
  const { learner, attendanceLogs, submissions, invoices, content, transportStudents, refDate } = params;
  const learnerAttendance = attendanceLogs.filter(
    (a) => a.userId === learner.id || a.userName.toLowerCase() === learner.displayName.toLowerCase()
  );
  const graded = submissions.filter(
    (s) => s.learnerId === learner.id && s.status === 'graded' && s.maxScore > 0
  );
  const quizAveragePct =
    graded.length > 0
      ? Math.round(
          graded.reduce((sum, s) => sum + (s.score / s.maxScore) * 100, 0) / graded.length
        )
      : null;
  const outstandingZar = invoices
    .filter(
      (i) =>
        (i.learnerId === learner.id ||
          i.learnerName.toLowerCase() === learner.displayName.toLowerCase()) &&
        i.status !== 'paid'
    )
    .reduce((sum, i) => sum + i.amountZar, 0);

  const matchedTransport = transportStudents.find(
    (t) =>
      t.learnerId === learner.id ||
      t.name.toLowerCase() === learner.displayName.toLowerCase()
  );
  const transportLabelMap: Record<TransportStudentRecord['status'], string> = {
    created: 'Scheduled on manifest',
    collected: 'Collected onboard',
    not_collected: 'Awaiting pickup',
    dropped_off: 'Dropped off home',
    absent: 'Sick / Absent (stays home)',
  };
  const deadlines = getUpcomingDeadlines(content, refDate).filter(
    (d) => d.daysUntil >= 0 && d.daysUntil <= 7
  );

  return {
    learnerId: learner.id,
    learnerName: learner.displayName,
    region: learner.region,
    points: learner.points || 0,
    streakDays: learner.streakDays || 0,
    attendancePresentCount: learnerAttendance.length,
    transportStatus: matchedTransport ? transportLabelMap[matchedTransport.status] : 'Not assigned to bus',
    gradedCount: graded.length,
    quizAveragePct,
    outstandingZar,
    upcomingDueCount: deadlines.length,
  };
}

export interface OnboardingChecklistItem {
  id: string;
  label: string;
  description: string;
  targetSection?: 'profile' | 'messages' | 'transport_tracker' | 'branches' | 'settings' | 'hub' | 'content';
}

export function getOnboardingChecklistForRole(role: RoleKey): OnboardingChecklistItem[] {
  if (role === 'super_admin' || role === 'admin' || role === 'regional_manager') {
    return [
      { id: 'admin-2fa', label: 'Review 2FA & security policy', description: 'Verify two-factor enforcement for staff and admins.', targetSection: 'settings' },
      { id: 'admin-branches', label: 'Confirm branch regions & branding', description: 'Check regional hubs, subdomains, and accent colors.', targetSection: 'branches' },
      { id: 'admin-moderation', label: 'Check chat moderation queue', description: 'Review PII-blocked attempts and quiet hours.', targetSection: 'messages' },
      { id: 'admin-transport', label: 'Verify Loctransie live route manifest', description: 'Confirm driver GPS and student pickup pins.', targetSection: 'transport_tracker' },
    ];
  }
  if (role === 'teacher') {
    return [
      { id: 'tchr-profile', label: 'Set preferred nickname & avatar', description: 'Update your display nickname and profile photo (full name is locked).', targetSection: 'profile' },
      { id: 'tchr-safeguard', label: 'Accept communication safety rules', description: 'Only message allocated learners and parents; no phone/email sharing.', targetSection: 'messages' },
      { id: 'tchr-content', label: 'Check upcoming assignment due dates', description: 'Confirm homework and quiz deadlines for your courses.', targetSection: 'content' },
    ];
  }
  if (role === 'driver') {
    return [
      { id: 'drv-gps', label: 'Enable live GPS & check bus stops', description: 'Verify pickup coordinates, student avatars, and geofence proximity alerts.', targetSection: 'transport_tracker' },
      { id: 'drv-fares', label: 'Publish bus fare plans & pricing', description: 'Set monthly and term transport rates for active routes.', targetSection: 'transport_tracker' },
      { id: 'drv-traffic', label: 'Review live traffic & school updates', description: 'Check accidents, detours, absence notices, and parent updates before departure.', targetSection: 'transport_tracker' },
      { id: 'drv-safeguard', label: 'Accept safeguarded chat policy', description: 'Message parents and school staff in-app without sharing personal phone numbers.', targetSection: 'messages' },
    ];
  }
  if (role === 'parent') {
    return [
      { id: 'par-profile', label: 'Confirm profile & push alerts', description: 'Keep contact preferences up to date for bus and school alerts.', targetSection: 'profile' },
      { id: 'par-digest', label: 'Review weekly learner digest', description: 'Check attendance, quiz averages, and tuition balance.', targetSection: 'transport_tracker' },
      { id: 'par-safeguard', label: 'Accept safeguarded chat policy', description: 'Use in-app chat for driver/teacher messages without sharing personal numbers.', targetSection: 'messages' },
    ];
  }
  return [
    { id: 'lrn-profile', label: 'Pick a nickname & avatar', description: 'Personalize your profile while your legal name stays protected.', targetSection: 'profile' },
    { id: 'lrn-hub', label: 'Launch a STEAM tool in Innovator Hub', description: 'Explore robotics, coding, or 3D circuits safely inside SteamHub.', targetSection: 'hub' },
    { id: 'lrn-safeguard', label: 'Accept learner safety pledge', description: 'Never share personal phone numbers, emails, or external links in chat.', targetSection: 'messages' },
  ];
}

export function computeChecklistProgress(
  items: OnboardingChecklistItem[],
  completedMap: Record<string, boolean> = {}
): { completed: number; total: number; percent: number } {
  const total = items.length;
  if (total === 0) return { completed: 0, total: 0, percent: 100 };
  const completed = items.filter((i) => Boolean(completedMap[i.id])).length;
  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
  };
}
