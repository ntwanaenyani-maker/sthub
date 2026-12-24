import React, { useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  Bus,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  Smartphone,
} from 'lucide-react';
import type {
  AppStateData,
  RoleKey,
  UserRecord,
} from '../types/steamhub';
import { formatZar, isAdminRole, isLearnerLinkedToActor, resolveUserBranchId } from '../utils/rbac';

interface MobileAppViewProps {
  data: AppStateData;
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  scopedBranchId: string;
  onPayInvoice: (invoiceId: string) => void;
  onTriggerMobilePush: (title: string, body: string) => void;
}

type PlatformKind = 'android' | 'ios' | 'flutter';
type MobileTab = 'feed' | 'schedule' | 'academics' | 'fees' | 'transport';

export const MobileAppView: React.FC<MobileAppViewProps> = ({
  data,
  activeUser,
  effectiveRole,
  scopedBranchId,
  onPayInvoice,
  onTriggerMobilePush,
}) => {
  const [platform, setPlatform] = useState<PlatformKind>('flutter');
  const [mobileTab, setMobileTab] = useState<MobileTab>('feed');
  const [checkoutInvoiceId, setCheckoutInvoiceId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'eft' | 'snapscan'>('card');

  // Determine learner context cleanly for Parents, Learners, Teachers (linked only), or Admins
  const learners = useMemo(
    () =>
      data.users.filter((u) => {
        if (u.role !== 'learner') return false;
        if (effectiveRole === 'teacher' || effectiveRole === 'parent') {
          return isLearnerLinkedToActor(effectiveRole, activeUser, u.id);
        }
        if (scopedBranchId !== 'all' && resolveUserBranchId(u) !== scopedBranchId) return false;
        return true;
      }),
    [data.users, effectiveRole, activeUser, scopedBranchId]
  );

  const defaultLearnerId = useMemo(() => {
    if (effectiveRole === 'learner') return activeUser.id;
    if (effectiveRole === 'parent' || effectiveRole === 'teacher') {
      return learners[0]?.id || activeUser.id;
    }
    return learners[0]?.id || data.users[0]?.id || '';
  }, [effectiveRole, activeUser, learners, data.users]);

  const [selectedLearnerId, setSelectedLearnerId] = useState(defaultLearnerId);
  const currentLearner =
    (effectiveRole === 'teacher' || effectiveRole === 'parent'
      ? learners.find((u) => u.id === selectedLearnerId) || learners[0]
      : data.users.find((u) => u.id === selectedLearnerId) || data.users.find((u) => u.id === defaultLearnerId)) ||
    activeUser;

  const learnerBranchId = resolveUserBranchId(currentLearner);
  const branch = data.branches.find((b) => b.id === learnerBranchId);

  const learnerTimetable = data.timetableSlots.filter(
    (s) => s.branchId === learnerBranchId || scopedBranchId === 'all'
  );
  const learnerHomework = data.content.filter(
    (c) => c.status === 'published' && (c.kind === 'homework' || c.kind === 'lesson')
  );
  const learnerAttendance = data.attendanceLogs.filter((a) => a.userId === currentLearner.id);
  const learnerExams = data.cbseExams.filter((ex) => ex.learnerId === currentLearner.id);
  const learnerInvoices = data.invoices.filter(
    (i) => i.learnerId === currentLearner.id || i.parentId === activeUser.id || isAdminRole(effectiveRole)
  );
  const routes = data.transportRoutes.filter(
    (r) => scopedBranchId === 'all' || r.branchId === learnerBranchId
  );

  const platformBadge =
    platform === 'android'
      ? 'Android Native (Kotlin · Play Store Build)'
      : platform === 'ios'
      ? 'iOS Native (SwiftUI · App Store Build)'
      : 'Flutter Unified (Android + iOS Shared Build)';

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Smart School Mobile App · Student & Parent Companion
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Mobile app portal
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Timetables, homework, syllabus progress, attendance calendars, CBSE results, notice boards, transport routes, push alerts, and mobile fee payment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] p-1">
            {(
              [
                { id: 'flutter', label: 'Flutter' },
                { id: 'android', label: 'Android' },
                { id: 'ios', label: 'iOS' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlatform(p.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  platform === p.id
                    ? 'bg-[#3B5BDB] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {learners.length > 0 && effectiveRole !== 'learner' && (
            <select
              aria-label="Select student profile for mobile view"
              value={currentLearner.id}
              onChange={(e) => setSelectedLearnerId(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              {learners.map((l) => (
                <option key={l.id} value={l.id}>
                  Student: {l.displayName}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Platform Status & Quick Push Trigger */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Smartphone className="w-5 h-5 text-[#3B5BDB] dark:text-[#6384FF] shrink-0" aria-hidden="true" />
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {platformBadge}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Active Student: {currentLearner.displayName} · {branch?.name || currentLearner.region}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            onTriggerMobilePush(
              'Smart School Push Alert',
              `${currentLearner.displayName}: Homework & timetable updated for ${branch?.name || currentLearner.region}.`
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer self-start sm:self-auto"
        >
          <Bell className="w-3.5 h-3.5" aria-hidden="true" />
          Send mobile push alert
        </button>
      </section>

      {/* Mobile Companion Tabs */}
      <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80">
        {(
          [
            { id: 'feed', label: 'Notices & Push Feed', icon: Bell },
            { id: 'schedule', label: 'Timetable & Syllabus', icon: CalendarDays },
            { id: 'academics', label: 'Homework, Attendance & CBSE', icon: FileSpreadsheet },
            { id: 'fees', label: 'Online Fee Payment', icon: CreditCard },
            { id: 'transport', label: 'Transport Routes', icon: Bus },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = mobileTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setMobileTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                active
                  ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {mobileTab === 'feed' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
              Notice board & push alerts
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.notifications.slice(0, 6).map((n) => (
                <div key={n.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {n.title}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {n.targetRegion}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{n.body}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Quick student summary
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Attendance logs</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {learnerAttendance.length} recorded
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Assigned homework</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {learnerHomework.length} active
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Transport route</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {routes[0]?.routeName || 'Campus Shuttle'}
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Pending fees</span>
                <span className="font-mono tabular-nums font-semibold text-amber-600 dark:text-amber-400">
                  {formatZar(
                    learnerInvoices.filter((i) => i.status !== 'paid').reduce((s, i) => s + i.amountZar, 0)
                  )}
                </span>
              </div>
            </div>
          </section>
        </div>
      )}

      {mobileTab === 'schedule' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
              Weekly class timetable
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {learnerTimetable.map((slot) => (
                <div key={slot.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {slot.subject}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {slot.day} · {slot.room} · {slot.teacherName}
                    </div>
                  </div>
                  <div className="font-mono text-xs tabular-nums font-semibold text-[#3B5BDB] dark:text-[#6384FF]">
                    {slot.time}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Syllabus status
            </h2>
            {data.onlineCourses.map((course) => {
              const totalLessons = course.sections.reduce((s, sec) => s + sec.lessons.length, 0);
              const enrollment = course.enrollments.find((e) => e.userId === currentLearner.id);
              const completed = enrollment ? enrollment.completedLessonIds.length : 0;
              const pct = totalLessons > 0 ? Math.round((completed / totalLessons) * 100) : 0;
              return (
                <div key={course.id}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{course.title}</span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">{pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-[#3B5BDB] dark:bg-[#6384FF]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      )}

      {mobileTab === 'academics' && (
        <div className="grid lg:grid-cols-3 gap-5">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              Homework tasks
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {learnerHomework.slice(0, 5).map((item) => (
                <div key={item.id} className="py-2.5">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{item.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {item.courseName} {item.dueDate ? `· Due ${item.dueDate}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
              Attendance calendar
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {learnerAttendance.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">No campus QR scans logged yet.</p>
              ) : (
                learnerAttendance.map((att) => (
                  <div key={att.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">{att.date}</div>
                      <div className="text-slate-500 dark:text-slate-400">
                        In {att.clockInAt} {att.clockOutAt ? `· Out ${att.clockOutAt}` : '· On campus'}
                      </div>
                    </div>
                    <span className={att.status === 'on_time' ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'font-semibold text-amber-600 dark:text-amber-400'}>
                      {att.status === 'on_time' ? 'On time' : 'Late'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
              Latest CBSE exam results
            </h2>
            {learnerExams.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">No published CBSE report card yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {learnerExams[0].subjects.map((sub) => {
                  const total = sub.periodicTest10 + sub.notebook5 + sub.enrichment5 + sub.termExam80;
                  return (
                    <div key={sub.id} className="py-2.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{sub.subject}</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {total}/100
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {mobileTab === 'fees' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                In-app online fee payment
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pay outstanding school invoices securely via Card, Instant EFT, or SnapScan QR.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {learnerInvoices.map((inv) => (
              <div key={inv.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {inv.courseName} · {inv.learnerName}
                  </div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {inv.id.toUpperCase()} · Due {inv.dueDate}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatZar(inv.amountZar)}
                  </span>
                  {inv.status === 'paid' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Paid
                    </span>
                  ) : checkoutInvoiceId === inv.id ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Payment gateway method"
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as 'card' | 'eft' | 'snapscan')}
                        className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                      >
                        <option value="card">Card Gateway</option>
                        <option value="eft">Instant EFT</option>
                        <option value="snapscan">SnapScan Mobile</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          onPayInvoice(inv.id);
                          setCheckoutInvoiceId(null);
                        }}
                        className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        Confirm payment
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCheckoutInvoiceId(inv.id)}
                      className="rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      Pay now
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {mobileTab === 'transport' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            School transport routes & driver dispatch
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {routes.map((r) => (
              <div key={r.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {r.routeName}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Stops: {r.stops.join(' → ')}
                  </div>
                  <div className="mt-1 text-xs font-mono text-slate-600 dark:text-slate-300">
                    Vehicle {r.vehiclePlate} · Driver: {r.driverName} ({r.driverPhone})
                  </div>
                </div>
                <div className="font-mono text-xs font-semibold text-[#3B5BDB] dark:text-[#6384FF] shrink-0">
                  {r.etaLabel}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
