import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  MapPin,
  Megaphone,
  Plus,
  Receipt,
  Route,
  Send,
  ShieldAlert,
  Tag,
  UserPlus,
  XCircle,
} from 'lucide-react';
import type {
  InvoiceRecord,
  NotificationItem,
  RoleKey,
  TransportAbsenceRequest,
  TransportFarePlan,
  TransportSignupRequest,
  TransportStudentRecord,
  TransportTrafficAlert,
  UserRecord,
} from '../types/steamhub';
import { formatZar, getLinkedLearnerIds } from '../utils/rbac';
import {
  approveTransportSignup,
  buildTransportInvoice,
  calculateFareInvoiceAmount,
  filterDriverTrafficAlerts,
  getStudentsWithoutTransport,
  summarizeDriverFinancials,
  type TransportBillingPeriod,
} from '../utils/driverTransport';
import { downloadCsvFile } from '../utils/storage';

export type DriverPanelTab = 'clients' | 'fares' | 'signups' | 'updates';

interface DriverOperationsPanelProps {
  activeTab: DriverPanelTab;
  activeUser: UserRecord | null;
  actorRole: RoleKey;
  canOperate: boolean;
  allUsers: UserRecord[];
  students: TransportStudentRecord[];
  invoices: InvoiceRecord[];
  fares: TransportFarePlan[];
  signups: TransportSignupRequest[];
  trafficAlerts: TransportTrafficAlert[];
  absenceRequests: TransportAbsenceRequest[];
  notifications: NotificationItem[];
  onChangeStudents: (next: TransportStudentRecord[]) => void;
  onChangeFares: (next: TransportFarePlan[]) => void;
  onChangeSignups: (next: TransportSignupRequest[]) => void;
  onChangeTrafficAlerts: (next: TransportTrafficAlert[]) => void;
  onCreateInvoice: (invoice: InvoiceRecord) => void;
  onMarkInvoicePaid: (invoiceId: string) => void;
  onDispatchRoleAlert: (
    title: string,
    body: string,
    targetRole: 'all' | RoleKey,
    severity?: 'info' | 'success' | 'warning'
  ) => void;
  onFocusAlertOnMap: (alert: TransportTrafficAlert) => void;
  onNotifyBanner: (msg: string) => void;
}

export const DriverOperationsPanel: React.FC<DriverOperationsPanelProps> = ({
  activeTab,
  activeUser,
  actorRole,
  canOperate,
  allUsers,
  students,
  invoices,
  fares,
  signups,
  trafficAlerts,
  absenceRequests,
  notifications,
  onChangeStudents,
  onChangeFares,
  onChangeSignups,
  onChangeTrafficAlerts,
  onCreateInvoice,
  onMarkInvoicePaid,
  onDispatchRoleAlert,
  onFocusAlertOnMap,
  onNotifyBanner,
}) => {
  // ---- Clients & Invoices state ----
  const [invoiceTargetId, setInvoiceTargetId] = useState<string>(students[0]?.id || '');
  const [invoicePeriod, setInvoicePeriod] = useState<TransportBillingPeriod>('monthly');
  const [invoicePlanId, setInvoicePlanId] = useState<string>(fares[0]?.id || '');
  const [invoiceCustomAmount, setInvoiceCustomAmount] = useState<string>('');
  const [invoiceDueDate, setInvoiceDueDate] = useState<string>(() => {
    const d = new Date(Date.now() + 14 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [invoiceNotes, setInvoiceNotes] = useState('');

  // ---- Bus Fares state ----
  const [editingFareId, setEditingFareId] = useState<string | null>(null);
  const [fareName, setFareName] = useState('');
  const [fareRoute, setFareRoute] = useState('Hatfield – Sunnyside – Brooklyn Loop');
  const [fareTripType, setFareTripType] = useState<TransportFarePlan['tripType']>('round_trip');
  const [fareMonthly, setFareMonthly] = useState('850');
  const [fareTerm, setFareTerm] = useState('2350');
  const [fareEffective, setFareEffective] = useState('2027-01-10');
  const [fareNotes, setFareNotes] = useState('');

  // ---- Sign-up state ----
  const eligibleWithoutTransport = useMemo(
    () => getStudentsWithoutTransport(allUsers, students, signups),
    [allUsers, students, signups]
  );
  const linkedChildren = useMemo(() => {
    if (!activeUser || actorRole !== 'parent') return [];
    const ids = getLinkedLearnerIds(activeUser);
    return allUsers.filter((u) => u.role === 'learner' && ids.includes(u.id));
  }, [activeUser, actorRole, allUsers]);

  const [signupLearnerName, setSignupLearnerName] = useState(
    actorRole === 'learner'
      ? activeUser?.displayName || ''
      : linkedChildren[0]?.displayName || eligibleWithoutTransport[0]?.displayName || ''
  );
  const [signupLearnerId, setSignupLearnerId] = useState(
    actorRole === 'learner'
      ? activeUser?.id || ''
      : linkedChildren[0]?.id || eligibleWithoutTransport[0]?.id || ''
  );
  const [signupGrade, setSignupGrade] = useState('Grade 8');
  const [signupParentName, setSignupParentName] = useState(
    actorRole === 'parent' ? activeUser?.displayName || '' : ''
  );
  const [signupAddress, setSignupAddress] = useState('');
  const [signupPlanId, setSignupPlanId] = useState(fares[0]?.id || '');
  const [signupNotes, setSignupNotes] = useState('');

  // ---- Traffic & Updates state ----
  const [trafficFilter, setTrafficFilter] = useState<'all' | TransportTrafficAlert['kind']>('all');
  const [showReportIncident, setShowReportIncident] = useState(false);
  const [incKind, setIncKind] = useState<TransportTrafficAlert['kind']>('accident');
  const [incSeverity, setIncSeverity] = useState<TransportTrafficAlert['severity']>('high');
  const [incTitle, setIncTitle] = useState('');
  const [incRoad, setIncRoad] = useState('');
  const [incDelay, setIncDelay] = useState('12');
  const [incAltRoute, setIncAltRoute] = useState('');

  const transportInvoices = useMemo(
    () =>
      invoices.filter(
        (i) => i.category === 'transport' || i.courseName.toLowerCase().includes('transport')
      ),
    [invoices]
  );
  const financials = useMemo(() => summarizeDriverFinancials(invoices), [invoices]);

  const schoolParentNotifications = useMemo(
    () =>
      notifications
        .filter((n) => n.targetRole === 'driver' || n.targetRole === 'all')
        .slice(0, 12),
    [notifications]
  );

  const filteredAlerts = useMemo(
    () => filterDriverTrafficAlerts(trafficAlerts, trafficFilter, true),
    [trafficAlerts, trafficFilter]
  );

  const handleSendInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const student = students.find((s) => s.id === invoiceTargetId) || students[0];
    if (!student) return;
    const plan = fares.find((f) => f.id === invoicePlanId) || fares[0];
    const parsedCustom = invoiceCustomAmount.trim() ? Number(invoiceCustomAmount) : undefined;
    const inv = buildTransportInvoice({
      student,
      plan,
      period: invoicePeriod,
      customAmountZar: parsedCustom,
      dueDate: invoiceDueDate,
      issuedBy: activeUser?.displayName || 'Bus Driver',
      notes: invoiceNotes,
    });
    onCreateInvoice(inv);
    onChangeStudents(
      students.map((s) => (s.id === student.id ? { ...s, billingStatus: 'pending', farePlanId: plan?.id || s.farePlanId } : s))
    );
    onDispatchRoleAlert(
      `Transport invoice sent: ${student.name}`,
      `${inv.courseName} — ${formatZar(inv.amountZar)} due ${inv.dueDate}. Issued by ${inv.issuedBy}.`,
      'parent',
      'info'
    );
    setInvoiceCustomAmount('');
    setInvoiceNotes('');
    onNotifyBanner(`Invoice ${inv.id.toUpperCase()} (${formatZar(inv.amountZar)}) sent for ${student.name}.`);
  };

  const handleExportTransportCsv = () => {
    const headers = ['Invoice ID', 'Account', 'Student', 'Description', 'Amount (ZAR)', 'Status', 'Due Date', 'Issued By'];
    const rows = transportInvoices.map((i) => [
      i.id.toUpperCase(),
      i.accountCode,
      i.learnerName,
      i.courseName,
      i.amountZar,
      i.status,
      i.dueDate,
      i.issuedBy || 'Driver',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    downloadCsvFile('loctransie-transport-invoices.csv', csv);
    onNotifyBanner('Exported transport invoices CSV.');
  };

  const resetFareForm = () => {
    setEditingFareId(null);
    setFareName('');
    setFareRoute('Hatfield – Sunnyside – Brooklyn Loop');
    setFareTripType('round_trip');
    setFareMonthly('850');
    setFareTerm('2350');
    setFareEffective('2027-01-10');
    setFareNotes('');
  };

  const handleSaveFare = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fareName.trim()) return;
    const monthly = Math.max(0, Number(fareMonthly) || 0);
    const term = Math.max(0, Number(fareTerm) || monthly * 3);
    const nowIso = new Date().toISOString();

    if (editingFareId) {
      const next = fares.map((f) =>
        f.id === editingFareId
          ? {
              ...f,
              name: fareName.trim(),
              routeName: fareRoute.trim(),
              tripType: fareTripType,
              monthlyFeeZar: monthly,
              termFeeZar: term,
              effectiveDate: fareEffective,
              notes: fareNotes.trim() || undefined,
              updatedAt: nowIso,
            }
          : f
      );
      onChangeFares(next);
      onDispatchRoleAlert(
        `Bus fare updated: ${fareName.trim()}`,
        `New rates: ${formatZar(monthly)}/month · ${formatZar(term)}/term effective ${fareEffective}.`,
        'parent',
        'info'
      );
      onNotifyBanner(`Updated fare plan "${fareName.trim()}" and notified parents.`);
    } else {
      const created: TransportFarePlan = {
        id: `fp-${Date.now().toString(36)}`,
        name: fareName.trim(),
        routeName: fareRoute.trim(),
        tripType: fareTripType,
        monthlyFeeZar: monthly,
        termFeeZar: term,
        effectiveDate: fareEffective,
        notes: fareNotes.trim() || undefined,
        active: true,
        updatedAt: nowIso,
      };
      onChangeFares([created, ...fares]);
      onDispatchRoleAlert(
        `New bus fare option: ${created.name}`,
        `${created.routeName} — ${formatZar(monthly)}/month · ${formatZar(term)}/term.`,
        'parent',
        'info'
      );
      onNotifyBanner(`Published new fare plan "${created.name}".`);
    }
    resetFareForm();
  };

  const handleBroadcastFareUpdate = (plan: TransportFarePlan) => {
    onDispatchRoleAlert(
      `Bus Fare Update: ${plan.name}`,
      `${plan.routeName} is ${formatZar(plan.monthlyFeeZar)}/month (${formatZar(plan.termFeeZar)}/term) effective ${plan.effectiveDate}.`,
      'all',
      'info'
    );
    onNotifyBanner(`Broadcast fare update for "${plan.name}" to school & parents.`);
  };

  const handleSubmitSignup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!signupLearnerName.trim() || !signupAddress.trim()) return;
    const plan = fares.find((f) => f.id === signupPlanId) || fares[0];
    const req: TransportSignupRequest = {
      id: `sig-${Date.now().toString(36)}`,
      learnerId: signupLearnerId || undefined,
      learnerName: signupLearnerName.trim(),
      grade: signupGrade.trim() || 'Grade 8',
      parentId: actorRole === 'parent' ? activeUser?.id : undefined,
      parentName: signupParentName.trim() || activeUser?.displayName || 'Parent / Guardian',
      pickupAddress: signupAddress.trim(),
      preferredPlanId: plan?.id,
      preferredRouteName: plan?.routeName,
      notes: signupNotes.trim() || undefined,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    onChangeSignups([req, ...signups]);
    onDispatchRoleAlert(
      `New transport sign-up: ${req.learnerName}`,
      `${req.parentName} requested pickup at ${req.pickupAddress} (${plan?.name || 'Standard fare'}).`,
      'driver',
      'info'
    );
    setSignupAddress('');
    setSignupNotes('');
    if (actorRole !== 'learner') {
      setSignupLearnerName('');
      setSignupLearnerId('');
    }
    onNotifyBanner(`Transport sign-up submitted for ${req.learnerName}! The driver has been notified.`);
  };

  const handleApproveSignup = (req: TransportSignupRequest) => {
    const plan = fares.find((f) => f.id === req.preferredPlanId) || fares[0];
    const { updatedSignup, newStudent } = approveTransportSignup(req, plan, students, activeUser?.id);
    onChangeSignups(signups.map((s) => (s.id === req.id ? updatedSignup : s)));
    onChangeStudents([newStudent, ...students]);
    const welcomeInv = buildTransportInvoice({
      student: newStudent,
      plan,
      period: 'monthly',
      dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      issuedBy: activeUser?.displayName || 'Bus Driver',
      notes: 'Initial transport enrolment invoice',
    });
    onCreateInvoice(welcomeInv);
    onDispatchRoleAlert(
      `Transport approved: ${req.learnerName}`,
      `${req.learnerName} is now on Bus #3 (${plan?.name || 'Shuttle'}). Initial invoice ${formatZar(welcomeInv.amountZar)} issued.`,
      'parent',
      'success'
    );
    onNotifyBanner(`Approved ${req.learnerName}: added to live map & manifest and generated initial invoice.`);
  };

  const handleDeclineSignup = (req: TransportSignupRequest) => {
    onChangeSignups(signups.map((s) => (s.id === req.id ? { ...s, status: 'declined' } : s)));
    onDispatchRoleAlert(
      `Transport request update: ${req.learnerName}`,
      `The request for ${req.pickupAddress} could not be accommodated on this route right now.`,
      'parent',
      'warning'
    );
    onNotifyBanner(`Declined sign-up request for ${req.learnerName}.`);
  };

  const handleReportIncident = (e: React.FormEvent) => {
    e.preventDefault();
    if (!incTitle.trim() || !incRoad.trim()) return;
    const jitter = (trafficAlerts.length % 5) * 0.0022;
    const created: TransportTrafficAlert = {
      id: `ta-${Date.now().toString(36)}`,
      kind: incKind,
      severity: incSeverity,
      title: incTitle.trim(),
      roadName: incRoad.trim(),
      lat: Number((-25.7479 + jitter).toFixed(5)),
      lng: Number((28.2293 - jitter).toFixed(5)),
      delayMinutes: Math.max(0, Number(incDelay) || 0),
      alternateRouteSummary: incAltRoute.trim() || 'Follow live traffic detour on the map.',
      source: canOperate ? 'driver_report' : 'school_dispatch',
      status: 'active',
      reportedBy: activeUser?.displayName || 'Driver',
      createdAt: new Date().toISOString(),
    };
    onChangeTrafficAlerts([created, ...trafficAlerts]);
    onDispatchRoleAlert(
      `Road alert (${created.kind.replace('_', ' ')}): ${created.roadName}`,
      `${created.title} — +${created.delayMinutes} min delay. ${created.alternateRouteSummary}`,
      'driver',
      created.severity === 'high' ? 'warning' : 'info'
    );
    setIncTitle('');
    setIncRoad('');
    setIncAltRoute('');
    setShowReportIncident(false);
    onNotifyBanner(`Posted road alert on ${created.roadName}.`);
  };

  if (activeTab === 'clients') {
    const selectedPlan = fares.find((f) => f.id === invoicePlanId) || fares[0];
    const previewAmt =
      invoiceCustomAmount.trim() && Number(invoiceCustomAmount) > 0
        ? Number(invoiceCustomAmount)
        : selectedPlan
        ? calculateFareInvoiceAmount(selectedPlan, invoicePeriod)
        : 650;

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
            <div className="text-xs text-slate-500">Transport Clients</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">{students.length}</div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
            <div className="text-xs text-emerald-600 dark:text-emerald-400">Collected</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">{formatZar(financials.collectedZar)}</div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
            <div className="text-xs text-amber-600 dark:text-amber-400">Pending</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300">{formatZar(financials.pendingZar)}</div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
            <div className="text-xs text-rose-600 dark:text-rose-400">Overdue ({financials.overdueCount})</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-300">{formatZar(financials.overdueZar)}</div>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          {canOperate && (
            <form
              onSubmit={handleSendInvoice}
              className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3.5 shadow-xs"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
                Send Transport Invoice
              </h3>
              <div className="space-y-2.5 text-xs">
                <div>
                  <label htmlFor="drv-inv-student" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Student / Client</label>
                  <select
                    id="drv-inv-student"
                    value={invoiceTargetId || students[0]?.id || ''}
                    onChange={(e) => setInvoiceTargetId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({s.grade})</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="drv-inv-plan" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Fare Plan</label>
                    <select
                      id="drv-inv-plan"
                      value={invoicePlanId || fares[0]?.id || ''}
                      onChange={(e) => setInvoicePlanId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                    >
                      {fares.map((f) => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="drv-inv-period" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Billing Period</label>
                    <select
                      id="drv-inv-period"
                      value={invoicePeriod}
                      onChange={(e) => setInvoicePeriod(e.target.value as TransportBillingPeriod)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                    >
                      <option value="monthly">Monthly</option>
                      <option value="term">Full Term</option>
                      <option value="weekly">Weekly</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="drv-inv-amt" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Override Amount (ZAR)</label>
                    <input
                      id="drv-inv-amt"
                      type="number"
                      min="1"
                      value={invoiceCustomAmount}
                      onChange={(e) => setInvoiceCustomAmount(e.target.value)}
                      placeholder={String(previewAmt)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="drv-inv-due" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Due Date</label>
                    <input
                      id="drv-inv-due"
                      type="date"
                      required
                      value={invoiceDueDate}
                      onChange={(e) => setInvoiceDueDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="drv-inv-notes" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Payment Note (optional)</label>
                  <input
                    id="drv-inv-notes"
                    value={invoiceNotes}
                    onChange={(e) => setInvoiceNotes(e.target.value)}
                    placeholder="EFT ref: Student name + month"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white py-2.5 text-xs font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                Send Invoice ({formatZar(previewAmt)})
              </button>
            </form>
          )}

          <div className={`${canOperate ? 'lg:col-span-7' : 'lg:col-span-12'} rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
                Transport Invoices ({transportInvoices.length})
              </h3>
              <button
                type="button"
                onClick={handleExportTransportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Export CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                    <th className="py-2 pr-3">Client</th>
                    <th className="py-2 pr-3">Fare / Period</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2 pr-3">Due</th>
                    <th className="py-2 pr-3">Status</th>
                    {canOperate && <th className="py-2 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {transportInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">{inv.learnerName}</td>
                      <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300 max-w-[200px] truncate">{inv.courseName}</td>
                      <td className="py-2.5 pr-3 font-mono font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">{formatZar(inv.amountZar)}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-500 whitespace-nowrap">{inv.dueDate}</td>
                      <td className="py-2.5 pr-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          inv.status === 'paid'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : inv.status === 'overdue'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}>
                          {inv.status}
                        </span>
                      </td>
                      {canOperate && (
                        <td className="py-2.5 text-right whitespace-nowrap">
                          {inv.status !== 'paid' ? (
                            <button
                              type="button"
                              onClick={() => {
                                onMarkInvoicePaid(inv.id);
                                onNotifyBanner(`Marked invoice for ${inv.learnerName} as paid.`);
                              }}
                              className="rounded bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-1 text-[10px] font-semibold cursor-pointer"
                            >
                              Mark Paid
                            </button>
                          ) : (
                            <span className="text-[11px] text-emerald-600 font-medium">Paid</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'fares') {
    return (
      <div className="grid lg:grid-cols-12 gap-6">
        {canOperate && (
          <form
            onSubmit={handleSaveFare}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3.5 shadow-xs"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Tag className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              {editingFareId ? 'Update Bus Fare Plan' : 'Create Bus Fare Plan'}
            </h3>
            <div className="space-y-2.5 text-xs">
              <div>
                <label htmlFor="fare-name" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Plan Name</label>
                <input
                  id="fare-name"
                  required
                  value={fareName}
                  onChange={(e) => setFareName(e.target.value)}
                  placeholder="Morning & Afternoon Shuttle"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="fare-route" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Route Coverage</label>
                <input
                  id="fare-route"
                  required
                  value={fareRoute}
                  onChange={(e) => setFareRoute(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="fare-trip" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Trip Type</label>
                  <select
                    id="fare-trip"
                    value={fareTripType}
                    onChange={(e) => setFareTripType(e.target.value as TransportFarePlan['tripType'])}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                  >
                    <option value="round_trip">Round Trip</option>
                    <option value="one_way">One-Way</option>
                    <option value="per_day">Flexi / Per-Day</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="fare-eff" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Effective Date</label>
                  <input
                    id="fare-eff"
                    type="date"
                    required
                    value={fareEffective}
                    onChange={(e) => setFareEffective(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="fare-monthly" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Monthly Fee (ZAR)</label>
                  <input
                    id="fare-monthly"
                    type="number"
                    min="0"
                    required
                    value={fareMonthly}
                    onChange={(e) => setFareMonthly(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="fare-term" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Term Fee (ZAR)</label>
                  <input
                    id="fare-term"
                    type="number"
                    min="0"
                    required
                    value={fareTerm}
                    onChange={(e) => setFareTerm(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="fare-notes" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Notes / Pricing Update Reason</label>
                <input
                  id="fare-notes"
                  value={fareNotes}
                  onChange={(e) => setFareNotes(e.target.value)}
                  placeholder="Includes live GPS notifications & sibling discount"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                />
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              {editingFareId && (
                <button
                  type="button"
                  onClick={resetFareForm}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="flex-1 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white py-2 text-xs font-semibold cursor-pointer"
              >
                {editingFareId ? 'Save Fare Update & Notify Parents' : 'Publish Fare Plan'}
              </button>
            </div>
          </form>
        )}

        <div className={`${canOperate ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-3`}>
          {fares.map((plan) => (
            <div key={plan.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{plan.name}</h4>
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-[#3B5BDB] dark:bg-blue-950/50 dark:text-blue-300 text-[10px] font-semibold uppercase">
                      {plan.tripType.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{plan.routeName} · Effective {plan.effectiveDate}</p>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold font-mono text-slate-900 dark:text-slate-100">
                    {formatZar(plan.monthlyFeeZar)}<span className="text-xs font-normal text-slate-500">/mo</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">{formatZar(plan.termFeeZar)} / term</div>
                </div>
              </div>
              {plan.notes && <p className="text-xs text-slate-600 dark:text-slate-300">{plan.notes}</p>}
              {canOperate && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFareId(plan.id);
                      setFareName(plan.name);
                      setFareRoute(plan.routeName);
                      setFareTripType(plan.tripType);
                      setFareMonthly(String(plan.monthlyFeeZar));
                      setFareTerm(String(plan.termFeeZar));
                      setFareEffective(plan.effectiveDate);
                      setFareNotes(plan.notes || '');
                    }}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" aria-hidden="true" />
                    Edit Price
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBroadcastFareUpdate(plan)}
                    className="inline-flex items-center gap-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    <Megaphone className="w-3 h-3" aria-hidden="true" />
                    Send Fare Update Notice
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'signups') {
    return (
      <div className="grid lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmitSignup}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3.5 shadow-xs"
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
            Sign Up for School Transport
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Don&apos;t have transport yet? Request a seat on Bus #3 in seconds — the driver receives an instant alert to approve and add your pickup stop to the map.
          </p>
          {eligibleWithoutTransport.length > 0 && (
            <div className="rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 p-2.5 text-[11px] space-y-1.5">
              <div className="font-semibold text-blue-900 dark:text-blue-200">
                Quick-pick learner without transport:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {eligibleWithoutTransport.slice(0, 4).map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setSignupLearnerId(u.id);
                      setSignupLearnerName(u.displayName);
                    }}
                    className="rounded border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-900 px-2 py-0.5 font-semibold text-[#3B5BDB] dark:text-blue-300 cursor-pointer"
                  >
                    + {u.displayName}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="space-y-2.5 text-xs">
            <div>
              <label htmlFor="sig-learner" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Student Full Name</label>
              <input
                id="sig-learner"
                required
                value={signupLearnerName}
                onChange={(e) => setSignupLearnerName(e.target.value)}
                placeholder="Mia Khumalo"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="sig-grade" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Grade</label>
                <input
                  id="sig-grade"
                  required
                  value={signupGrade}
                  onChange={(e) => setSignupGrade(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="sig-parent" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Parent / Guardian</label>
                <input
                  id="sig-parent"
                  required
                  value={signupParentName}
                  onChange={(e) => setSignupParentName(e.target.value)}
                  placeholder="Parent name"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label htmlFor="sig-address" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Home Pickup Address</label>
              <input
                id="sig-address"
                required
                value={signupAddress}
                onChange={(e) => setSignupAddress(e.target.value)}
                placeholder="18 Duncan Street, Hatfield, Pretoria"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="sig-plan" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Preferred Bus Fare Plan</label>
              <select
                id="sig-plan"
                value={signupPlanId || fares[0]?.id || ''}
                onChange={(e) => setSignupPlanId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              >
                {fares.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} — {formatZar(f.monthlyFeeZar)}/mo
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sig-notes" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Notes (gate code, pickup time, allergies)</label>
              <input
                id="sig-notes"
                value={signupNotes}
                onChange={(e) => setSignupNotes(e.target.value)}
                placeholder="e.g. Gate 2 outside school"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white py-2.5 text-xs font-semibold cursor-pointer"
          >
            Submit Transport Sign-Up
          </button>
        </form>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Transport Sign-Up Requests ({signups.length})
          </h3>
          {signups.length === 0 ? (
            <p className="text-xs text-slate-500">No transport sign-up requests yet.</p>
          ) : (
            <div className="space-y-3">
              {signups.map((req) => {
                const plan = fares.find((f) => f.id === req.preferredPlanId);
                return (
                  <div key={req.id} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 p-4 space-y-2 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {req.learnerName} <span className="font-normal text-slate-500">· {req.grade}</span>
                        </div>
                        <div className="text-slate-600 dark:text-slate-400">
                          Parent: {req.parentName} · Pickup: {req.pickupAddress}
                        </div>
                        <div className="text-[11px] text-[#3B5BDB] dark:text-blue-400 font-medium mt-0.5">
                          Plan: {plan ? `${plan.name} (${formatZar(plan.monthlyFeeZar)}/mo)` : req.preferredRouteName || 'Standard'}
                        </div>
                        {req.notes && <div className="text-[11px] text-slate-500 mt-0.5">Note: {req.notes}</div>}
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                        req.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : req.status === 'declined'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}>
                        {req.status}
                      </span>
                    </div>
                    {canOperate && req.status === 'pending' && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => handleApproveSignup(req)}
                          className="inline-flex items-center gap-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Approve &amp; Add to Bus
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeclineSignup(req)}
                          className="inline-flex items-center gap-1 rounded border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // activeTab === 'updates' (Traffic, Accidents, Better Routes + School/Parent Updates Inbox)
  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-500" aria-hidden="true" />
            Traffic, Accidents &amp; Better Routes ({filteredAlerts.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter road alerts"
              value={trafficFilter}
              onChange={(e) => setTrafficFilter(e.target.value as typeof trafficFilter)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px]"
            >
              <option value="all">All alerts</option>
              <option value="accident">Accidents</option>
              <option value="traffic">Traffic</option>
              <option value="roadwork">Roadwork</option>
              <option value="closure">Closures</option>
              <option value="better_route">Better Routes</option>
            </select>
            <button
              type="button"
              onClick={() => setShowReportIncident((p) => !p)}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Report Road Alert
            </button>
          </div>
        </div>

        {showReportIncident && (
          <form onSubmit={handleReportIncident} className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20 p-4 space-y-3 text-xs">
            <div className="grid sm:grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="inc-kind" className="block font-semibold mb-1">Type</label>
                <select id="inc-kind" value={incKind} onChange={(e) => setIncKind(e.target.value as TransportTrafficAlert['kind'])} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
                  <option value="accident">Accident</option>
                  <option value="traffic">Heavy Traffic</option>
                  <option value="roadwork">Roadwork</option>
                  <option value="closure">Road Closure</option>
                  <option value="better_route">Better Route Tip</option>
                </select>
              </div>
              <div>
                <label htmlFor="inc-sev" className="block font-semibold mb-1">Severity</label>
                <select id="inc-sev" value={incSeverity} onChange={(e) => setIncSeverity(e.target.value as TransportTrafficAlert['severity'])} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
                  <option value="high">High</option>
                  <option value="moderate">Moderate</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div>
                <label htmlFor="inc-delay" className="block font-semibold mb-1">Delay (min)</label>
                <input id="inc-delay" type="number" min="0" value={incDelay} onChange={(e) => setIncDelay(e.target.value)} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono" />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="inc-title" className="block font-semibold mb-1">Headline</label>
                <input id="inc-title" required value={incTitle} onChange={(e) => setIncTitle(e.target.value)} placeholder="Lane blocked near traffic circle" className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
              </div>
              <div>
                <label htmlFor="inc-road" className="block font-semibold mb-1">Road / Intersection</label>
                <input id="inc-road" required value={incRoad} onChange={(e) => setIncRoad(e.target.value)} placeholder="Atterbury Rd & Lois Ave" className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
              </div>
            </div>
            <div>
              <label htmlFor="inc-alt" className="block font-semibold mb-1">Suggested Better Route / Detour</label>
              <input id="inc-alt" value={incAltRoute} onChange={(e) => setIncAltRoute(e.target.value)} placeholder="Take Garsfontein Rd instead to avoid congestion" className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowReportIncident(false)} className="rounded border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded bg-rose-600 text-white px-3 py-1.5 font-semibold cursor-pointer">Post Alert &amp; Notify Driver</button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {filteredAlerts.map((alert) => {
            const isBetter = alert.kind === 'better_route';
            const badgeClass =
              alert.status === 'resolved'
                ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                : isBetter
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : alert.severity === 'high'
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300';

            return (
              <div key={alert.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 shadow-xs space-y-2 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      {isBetter ? (
                        <Route className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className={`w-4 h-4 shrink-0 ${alert.severity === 'high' ? 'text-rose-600' : 'text-amber-500'}`} aria-hidden="true" />
                      )}
                      <span className="font-bold text-slate-900 dark:text-slate-100">{alert.title}</span>
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {alert.roadName} · {alert.delayMinutes > 0 ? `+${alert.delayMinutes} min delay` : 'Faster option'} · Reported by {alert.reportedBy}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${badgeClass}`}>
                    {alert.status === 'resolved' ? 'Resolved' : alert.kind.replace('_', ' ')}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-900 px-3 py-2 text-slate-700 dark:text-slate-300">
                  <span className="font-semibold">Route advice:</span> {alert.alternateRouteSummary}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onFocusAlertOnMap(alert)}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <MapPin className="w-3 h-3 text-[#3B5BDB]" aria-hidden="true" />
                    Show on Map
                  </button>
                  {canOperate && (
                    <button
                      type="button"
                      onClick={() => {
                        onChangeTrafficAlerts(
                          trafficAlerts.map((a) =>
                            a.id === alert.id
                              ? { ...a, status: a.status === 'active' ? 'resolved' : 'active' }
                              : a
                          )
                        );
                      }}
                      className="rounded border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {alert.status === 'active' ? 'Mark Cleared' : 'Reopen'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
          School &amp; Parent Updates for Driver
        </h3>

        {absenceRequests.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-rose-600">
              Latest Absence Updates ({absenceRequests.length})
            </div>
            {absenceRequests.slice(0, 4).map((req) => (
              <div key={req.id} className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/30 p-3 text-xs">
                <div className="font-bold text-slate-900 dark:text-slate-100">{req.learnerName} · {req.date}</div>
                <div className="text-slate-600 dark:text-slate-300">{req.parentName}: {req.reason}</div>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            School &amp; Dispatch Feed ({schoolParentNotifications.length})
          </div>
          {schoolParentNotifications.length === 0 ? (
            <p className="text-xs text-slate-500">No school or parent dispatches yet.</p>
          ) : (
            schoolParentNotifications.map((n) => (
              <div key={n.id} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 p-3 text-xs space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-slate-100">{n.title}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase ${
                    n.severity === 'warning'
                      ? 'bg-amber-100 text-amber-800'
                      : n.severity === 'success'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-blue-100 text-blue-800'
                  }`}>
                    {n.targetRole === 'all' ? 'All' : 'Driver'}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300">{n.body}</p>
                <div className="text-[10px] text-slate-400">From {n.senderName}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
