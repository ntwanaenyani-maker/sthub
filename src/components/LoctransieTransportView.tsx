// Source: Google Maps Platform Code Assist
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, Map, AdvancedMarker, Pin } from '@vis.gl/react-google-maps';
import {
  Bus,
  Navigation,
  MapPin,
  MessageSquare,
  AlertTriangle,
  ShieldCheck,
  Send,
  Radio,
  Plus,
  Smartphone,
  BellRing,
  CalendarX2,
  CheckCircle2,
  LocateFixed,
  Home,
  X,
  Receipt,
  Tag,
  UserPlus,
  TrafficCone,
  Route,
  Bell,
} from 'lucide-react';
import type {
  InvoiceRecord,
  NotificationItem,
  RoleKey,
  SchoolOrganization,
  TransportAbsenceRequest,
  TransportFarePlan,
  TransportSignupRequest,
  TransportStudentRecord,
  TransportTrafficAlert,
  UserRecord,
} from '../types/steamhub';
import { getLinkedLearnerIds, isAdminRole } from '../utils/rbac';
import { detectChatContactInfo } from '../utils/chatSecurity';
import {
  findApproachingStudents,
  getStudentInitials,
  shouldShowStudentAvatarOnMap,
} from '../utils/freeTierFeatures';
import type { ComputedRouteOption } from '../utils/driverTransport';
import { DriverOperationsPanel, type DriverPanelTab } from './DriverOperationsPanel';
import { AlternativeRoutesOverlay, TrafficLayerOverlay } from './MapTrafficAndRoutes';

const AVATAR_EMOJIS = ['👧', '👦', '🧑', '👩', '🌟', '🚀', '🤖', '🎒'];

export const DEFAULT_TRANSPORT_STUDENTS: TransportStudentRecord[] = [
  { id: 's-1', learnerId: 'u-learner-1', name: 'Ava Mokoena', grade: 'Grade 6', address: '55 Sunnyside Ave, Pretoria', lat: -25.7540, lng: 28.2210, avatarEmoji: '👧', status: 'not_collected' },
  { id: 's-2', name: 'Khumalo Dlamini', grade: 'Grade 8', address: '14 Arcadia Street, Pretoria', lat: -25.7450, lng: 28.2310, avatarEmoji: '👦', status: 'collected' },
  { id: 's-3', name: 'Zola Mthembu', grade: 'Grade 9', address: '22 Lynwood Road, Pretoria', lat: -25.7495, lng: 28.2360, avatarEmoji: '🧑', status: 'not_collected' },
  { id: 's-4', name: 'Thabo Naidoo', grade: 'Grade 7', address: '8 University Estate, Pretoria', lat: -25.7400, lng: 28.2200, avatarEmoji: '🚀', status: 'dropped_off' },
  { id: 's-5', name: 'Lethabo Khumalo', grade: 'Grade 10', address: '101 Hatfield Road, Pretoria', lat: -25.7640, lng: 28.2500, avatarEmoji: '🤖', status: 'absent' },
];

interface LoctransieTransportViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
  effectiveRole?: RoleKey;
  allUsers?: UserRecord[];
  students?: TransportStudentRecord[];
  absenceRequests?: TransportAbsenceRequest[];
  invoices?: InvoiceRecord[];
  fares?: TransportFarePlan[];
  signups?: TransportSignupRequest[];
  trafficAlerts?: TransportTrafficAlert[];
  notifications?: NotificationItem[];
  onChangeStudents?: (next: TransportStudentRecord[]) => void;
  onChangeFares?: (next: TransportFarePlan[]) => void;
  onChangeSignups?: (next: TransportSignupRequest[]) => void;
  onChangeTrafficAlerts?: (next: TransportTrafficAlert[]) => void;
  onCreateInvoice?: (invoice: InvoiceRecord) => void;
  onMarkInvoicePaid?: (invoiceId: string) => void;
  onSubmitAbsence?: (request: Omit<TransportAbsenceRequest, 'id' | 'status' | 'createdAt'>) => void;
  onAcknowledgeAbsence?: (absenceId: string) => void;
  onDispatchAlert?: (title: string, body: string, severity?: 'info' | 'success' | 'warning') => void;
  onDispatchRoleAlert?: (
    title: string,
    body: string,
    targetRole: 'all' | RoleKey,
    severity?: 'info' | 'success' | 'warning'
  ) => void;
  onFlagChatPii?: (recipientName: string, reasons: string[], snippet: string) => void;
}

export const LoctransieTransportView: React.FC<LoctransieTransportViewProps> = ({
  activeUser,
  activeSchool,
  effectiveRole,
  allUsers = [],
  students: externalStudents,
  absenceRequests: externalAbsences,
  invoices: externalInvoices = [],
  fares: externalFares = [],
  signups: externalSignups = [],
  trafficAlerts: externalTrafficAlerts = [],
  notifications = [],
  onChangeStudents,
  onChangeFares,
  onChangeSignups,
  onChangeTrafficAlerts,
  onCreateInvoice,
  onMarkInvoicePaid,
  onSubmitAbsence,
  onAcknowledgeAbsence,
  onDispatchAlert,
  onDispatchRoleAlert,
  onFlagChatPii,
}) => {
  const actorRole: RoleKey = effectiveRole || activeUser?.role || 'learner';
  const canAdmin = isAdminRole(actorRole) || actorRole === 'driver';
  const isParent = actorRole === 'parent';

  const [activeTab, setActiveTab] = useState<'map' | DriverPanelTab>('map');
  const [showLiveTraffic, setShowLiveTraffic] = useState(true);
  const [showAltRoutes, setShowAltRoutes] = useState(false);
  const [routeOptions, setRouteOptions] = useState<ComputedRouteOption[]>([]);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);

  const [localFares, setLocalFares] = useState<TransportFarePlan[]>(externalFares);
  const [localSignups, setLocalSignups] = useState<TransportSignupRequest[]>(externalSignups);
  const [localTrafficAlerts, setLocalTrafficAlerts] = useState<TransportTrafficAlert[]>(externalTrafficAlerts);
  const [localInvoices, setLocalInvoices] = useState<InvoiceRecord[]>(externalInvoices);

  const fares = onChangeFares ? externalFares : localFares;
  const signups = onChangeSignups ? externalSignups : localSignups;
  const trafficAlerts = onChangeTrafficAlerts ? externalTrafficAlerts : localTrafficAlerts;
  const invoices = onCreateInvoice ? externalInvoices : localInvoices;

  const [localStudents, setLocalStudents] = useState<TransportStudentRecord[]>(
    externalStudents && externalStudents.length > 0 ? externalStudents : DEFAULT_TRANSPORT_STUDENTS
  );
  const students = externalStudents && externalStudents.length > 0 ? externalStudents : localStudents;

  const setStudents = (updater: (prev: TransportStudentRecord[]) => TransportStudentRecord[]) => {
    const next = updater(students);
    setLocalStudents(next);
    onChangeStudents?.(next);
  };

  const [localAbsences, setLocalAbsences] = useState<TransportAbsenceRequest[]>([]);
  const absenceRequests = externalAbsences ?? localAbsences;

  const [driverMobileMode, setDriverMobileMode] = useState(false);
  const [driverGpsActive, setDriverGpsActive] = useState(true);
  const [deviceGpsTracking, setDeviceGpsTracking] = useState(false);
  const [gpsStatusNote, setGpsStatusNote] = useState<string>('Pretoria Route · Ready');
  const [driverPos, setDriverPos] = useState({ lat: -25.7479, lng: 28.2293 });
  const [alertedIds, setAlertedIds] = useState<Record<string, boolean>>({});
  const watchIdRef = useRef<number | null>(null);

  const [filterStatus, setFilterStatus] = useState<'all' | 'created' | 'collected' | 'not_collected' | 'dropped_off' | 'absent'>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  // Add student form state
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [newName, setNewName] = useState('');
  const [newGrade, setNewGrade] = useState('Grade 8');
  const [newAddress, setNewAddress] = useState('');
  const [newLat, setNewLat] = useState('-25.7460');
  const [newLng, setNewLng] = useState('28.2300');
  const [newAvatarEmoji, setNewAvatarEmoji] = useState('🎒');
  const [newStatus, setNewStatus] = useState<TransportStudentRecord['status']>('created');

  // Parent absence request state
  const linkedChildren = useMemo(() => {
    if (!activeUser || !isParent) return [];
    const ids = getLinkedLearnerIds(activeUser);
    return allUsers.filter((u) => u.role === 'learner' && ids.includes(u.id));
  }, [activeUser, isParent, allUsers]);

  const [absenceStudentId, setAbsenceStudentId] = useState<string>('');
  const [absenceDate, setAbsenceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [absenceReason, setAbsenceReason] = useState('');

  const [messages, setMessages] = useState<Array<{ id: string; sender: string; time: string; text: string; role: string }>>([
    { id: 'm-1', sender: 'Thandi Mokoena (Parent)', time: '07:15 AM', text: 'Ava Mokoena may need a quick morning check-in before pickup.', role: 'parent' },
    { id: 'm-2', sender: 'Driver Sipho (Bus #3)', time: '07:20 AM', text: 'Noted, I will confirm on arrival near Sunnyside Ave.', role: 'driver' },
  ]);
  const [replyText, setReplyText] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [breakdownAlerted, setBreakdownAlerted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  // Compute approaching students within 2 km (~5 min ETA) using free client-side Haversine math
  const approaching = useMemo(
    () => findApproachingStudents(driverPos, students, 2.0, 24),
    [driverPos, students]
  );

  // Clean up browser geolocation watcher on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const handleToggleDeviceGps = () => {
    if (deviceGpsTracking) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setDeviceGpsTracking(false);
      setGpsStatusNote('Device GPS paused · Using last known coordinates');
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatusNote('Browser geolocation unavailable on this device.');
      return;
    }
    setGpsStatusNote('Requesting live device GPS permission…');
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setDriverPos({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setDriverGpsActive(true);
        setDeviceGpsTracking(true);
        setGpsStatusNote(`Live GPS active (±${Math.round(pos.coords.accuracy)}m accuracy)`);
      },
      (err) => {
        setDeviceGpsTracking(false);
        setGpsStatusNote(`GPS error: ${err.message}. Use Simulate Step on desktop.`);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 }
    );
    watchIdRef.current = id;
  };

  const handleSimulateMoveTowardNext = () => {
    const nextPending = students.find((s) => s.status === 'not_collected' || s.status === 'created');
    if (!nextPending) {
      setNotice('All active students on the manifest are collected or marked absent.');
      return;
    }
    const nextLat = driverPos.lat + (nextPending.lat - driverPos.lat) * 0.45;
    const nextLng = driverPos.lng + (nextPending.lng - driverPos.lng) * 0.45;
    setDriverPos({ lat: Number(nextLat.toFixed(5)), lng: Number(nextLng.toFixed(5)) });
    setGpsStatusNote(`Approaching ${nextPending.name}'s stop`);
  };

  const handleSendGeofenceAlert = (studentName: string, studentId: string, etaMinutes: number, distanceKm: number) => {
    setAlertedIds((prev) => ({ ...prev, [studentId]: true }));
    const body = `Bus #3 is ${distanceKm} km away (~${etaMinutes} min ETA) from ${studentName}'s pickup stop.`;
    onDispatchAlert?.(`Bus arriving soon: ${studentName}`, body, 'info');
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification('Loctransie Bus Arriving Soon', { body });
      } catch {
        // Ignore if browser blocks Notification constructor
      }
    }
    setNotice(`Proximity alert dispatched for ${studentName} (~${etaMinutes} min ETA).`);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    const pii = detectChatContactInfo(replyText);
    if (pii.blocked) {
      setChatError(pii.reasons[0]);
      onFlagChatPii?.('Driver / Parent Thread', pii.reasons, replyText.trim().slice(0, 140));
      return;
    }
    setChatError(null);
    setMessages((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        sender: activeUser?.displayName || 'User',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        text: replyText.trim(),
        role: canAdmin ? 'driver' : 'parent',
      },
    ]);
    setReplyText('');
  };

  const handleTriggerBreakdown = () => {
    setBreakdownAlerted(true);
    const msg = `Bus #3 breakdown telemetry dispatched at ${driverPos.lat.toFixed(4)}, ${driverPos.lng.toFixed(4)} to Administration and Onboard Parents.`;
    onDispatchAlert?.('EMERGENCY: Transport Breakdown', msg, 'warning');
    setNotice(`EMERGENCY BROADCAST: ${msg}`);
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newAddress.trim()) return;
    const parsedLat = parseFloat(newLat) || -25.747;
    const parsedLng = parseFloat(newLng) || 28.228;
    const created: TransportStudentRecord = {
      id: `s-${Date.now()}`,
      name: newName.trim(),
      grade: newGrade.trim(),
      address: newAddress.trim(),
      lat: parsedLat,
      lng: parsedLng,
      avatarEmoji: newAvatarEmoji || '🎒',
      status: newStatus,
      lastUpdatedAt: new Date().toISOString(),
    };
    setStudents((prev) => [created, ...prev]);
    setNewName('');
    setNewAddress('');
    setShowAddStudent(false);
    setNotice(`Added ${created.name} to the Loctransie manifest and live map.`);
  };

  const resolveStudentAvatar = (s: TransportStudentRecord) => {
    const matched = allUsers.find(
      (u) =>
        (s.learnerId && u.id === s.learnerId) ||
        u.displayName.toLowerCase() === s.name.toLowerCase()
    );
    return {
      avatarUrl: s.avatarUrl || matched?.avatarUrl || null,
      avatarEmoji: s.avatarEmoji || matched?.avatarEmoji || '',
    };
  };

  const statusMeta = (status: TransportStudentRecord['status']) => {
    switch (status) {
      case 'collected':
        return {
          label: 'On Bus (Hidden)',
          shortBadge: 'On Bus',
          ringClass: 'ring-emerald-500 border-emerald-600 bg-emerald-50',
          badgeClass: 'bg-emerald-600 text-white',
          pillClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
        };
      case 'dropped_off':
        return {
          label: 'Dropped Off Home',
          shortBadge: 'Home',
          ringClass: 'ring-teal-500 border-teal-600 bg-teal-50',
          badgeClass: 'bg-teal-600 text-white',
          pillClass: 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300',
        };
      case 'absent':
        return {
          label: 'Sick / Absent (Home)',
          shortBadge: 'Sick',
          ringClass: 'ring-rose-500 border-rose-600 bg-rose-50',
          badgeClass: 'bg-rose-600 text-white',
          pillClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
        };
      case 'not_collected':
        return {
          label: 'Awaiting Pickup',
          shortBadge: 'Wait',
          ringClass: 'ring-amber-500 border-amber-500 bg-amber-50',
          badgeClass: 'bg-amber-600 text-white',
          pillClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
        };
      default:
        return {
          label: 'Scheduled',
          shortBadge: 'Stop',
          ringClass: 'ring-blue-500 border-blue-500 bg-blue-50',
          badgeClass: 'bg-blue-600 text-white',
          pillClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
        };
    }
  };

  const handleUpdateStudentStatus = (id: string, status: TransportStudentRecord['status']) => {
    const target = students.find((s) => s.id === id);
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status, lastUpdatedAt: new Date().toISOString() } : s))
    );
    if (status === 'collected' && selectedStudentId === id) {
      setSelectedStudentId(null);
    }
    if (target) {
      const actionNote =
        status === 'collected'
          ? 'collected onto Bus #3 (avatar removed from map)'
          : status === 'dropped_off'
          ? 'dropped off safely at home (avatar restored on map)'
          : status === 'absent'
          ? 'marked sick/absent (avatar stays home on map)'
          : 'marked awaiting pickup';
      setNotice(`${target.name} ${actionNote}.`);
      onDispatchAlert?.(
        `Transport status: ${target.name}`,
        `${target.name} ${actionNote}.`,
        status === 'absent' ? 'warning' : 'success'
      );
    }
  };

  const handleSubmitAbsenceForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUser || !absenceReason.trim()) return;
    const selectedStudent =
      students.find((s) => s.id === absenceStudentId) ||
      (linkedChildren[0]
        ? students.find(
            (s) =>
              s.learnerId === linkedChildren[0].id ||
              s.name.toLowerCase() === linkedChildren[0].displayName.toLowerCase()
          )
        : undefined) ||
      students[0];
    if (!selectedStudent) return;

    const payload: Omit<TransportAbsenceRequest, 'id' | 'status' | 'createdAt'> = {
      studentId: selectedStudent.id,
      learnerId: selectedStudent.learnerId || linkedChildren[0]?.id,
      learnerName: selectedStudent.name,
      parentId: activeUser.id,
      parentName: activeUser.displayName,
      date: absenceDate,
      reason: absenceReason.trim(),
    };

    if (onSubmitAbsence) {
      onSubmitAbsence(payload);
    } else {
      setLocalAbsences((prev) => [
        {
          ...payload,
          id: `abs-${Date.now()}`,
          status: 'submitted',
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setStudents((prev) =>
        prev.map((s) =>
          s.id === selectedStudent.id ? { ...s, status: 'absent', lastUpdatedAt: new Date().toISOString() } : s
        )
      );
    }
    setAbsenceReason('');
    setNotice(
      `Absence request submitted for ${selectedStudent.name} (${absenceDate}). Manifest pin updated to Absent and driver notified.`
    );
  };

  const filteredStudents = students.filter((s) => filterStatus === 'all' || s.status === filterStatus);
  const visibleMapStudents = filteredStudents.filter((s) => shouldShowStudentAvatarOnMap(s.status));
  const selectedStudent = selectedStudentId
    ? students.find((s) => s.id === selectedStudentId && shouldShowStudentAvatarOnMap(s.status)) || null
    : null;

  const counts = {
    created: students.filter((s) => s.status === 'created').length,
    collected: students.filter((s) => s.status === 'collected').length,
    not_collected: students.filter((s) => s.status === 'not_collected').length,
    dropped_off: students.filter((s) => s.status === 'dropped_off').length,
    absent: students.filter((s) => s.status === 'absent').length,
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-1 sm:px-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Bus className="w-6 h-6 text-[#3B5BDB]" aria-hidden="true" />
            Loctransie Bus &amp; Transport Live GPS Tracking
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Live Google Maps telemetry, browser Driver Mobile GPS mode, free Haversine proximity alerts, and parent absence routing for {activeSchool?.name || 'SteamHub'}.
          </p>
        </div>
        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 shrink-0">
          {canAdmin && (
            <>
              <button
                type="button"
                onClick={() => setDriverMobileMode((p) => !p)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  driverMobileMode
                    ? 'border-[#3B5BDB] bg-[#3B5BDB] text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] text-slate-800 dark:text-slate-200'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                {driverMobileMode ? 'Exit Driver Mode' : 'Driver Mobile Mode'}
              </button>
              <button
                type="button"
                onClick={() => setShowAddStudent(!showAddStudent)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Student
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleTriggerBreakdown}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer shadow-xs"
          >
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            {breakdownAlerted ? 'Emergency Sent' : 'Report Breakdown'}
          </button>
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 p-4 text-xs text-blue-900 dark:text-blue-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#3B5BDB] shrink-0" aria-hidden="true" />
            <span className="font-semibold">{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="text-xs underline cursor-pointer shrink-0">Dismiss</button>
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2" role="tablist" aria-label="Loctransie sections">
        {[
          { id: 'map' as const, label: 'Live Map & Manifest', icon: Navigation, badge: 0 },
          ...(canAdmin
            ? [{ id: 'clients' as const, label: 'Clients & Invoices', icon: Receipt, badge: 0 }]
            : []),
          { id: 'fares' as const, label: 'Bus Fares & Pricing', icon: Tag, badge: 0 },
          {
            id: 'signups' as const,
            label: canAdmin ? 'Transport Sign-Ups' : 'Sign Up for Bus',
            icon: UserPlus,
            badge: signups.filter((s) => s.status === 'pending').length,
          },
          {
            id: 'updates' as const,
            label: 'Traffic & Updates',
            icon: Bell,
            badge: trafficAlerts.filter((a) => a.status === 'active').length,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#3B5BDB] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {tab.label}
              {tab.badge > 0 && (
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold leading-none ${
                  active ? 'bg-white/25 text-white' : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                }`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activeTab !== 'map' ? (
        <DriverOperationsPanel
          activeTab={activeTab}
          activeUser={activeUser}
          actorRole={actorRole}
          canOperate={canAdmin}
          allUsers={allUsers}
          students={students}
          invoices={invoices}
          fares={fares}
          signups={signups}
          trafficAlerts={trafficAlerts}
          absenceRequests={absenceRequests}
          notifications={notifications}
          onChangeStudents={(next) => {
            setLocalStudents(next);
            onChangeStudents?.(next);
          }}
          onChangeFares={(next) => {
            setLocalFares(next);
            onChangeFares?.(next);
          }}
          onChangeSignups={(next) => {
            setLocalSignups(next);
            onChangeSignups?.(next);
          }}
          onChangeTrafficAlerts={(next) => {
            setLocalTrafficAlerts(next);
            onChangeTrafficAlerts?.(next);
          }}
          onCreateInvoice={(inv) => {
            if (onCreateInvoice) onCreateInvoice(inv);
            else setLocalInvoices((prev) => [inv, ...prev]);
          }}
          onMarkInvoicePaid={(id) => {
            if (onMarkInvoicePaid) onMarkInvoicePaid(id);
            else
              setLocalInvoices((prev) =>
                prev.map((i) => (i.id === id ? { ...i, status: 'paid', paidAt: new Date().toISOString().slice(0, 10) } : i))
              );
          }}
          onDispatchRoleAlert={(title, body, targetRole, severity) => {
            if (onDispatchRoleAlert) onDispatchRoleAlert(title, body, targetRole, severity);
            else onDispatchAlert?.(title, body, severity);
          }}
          onFocusAlertOnMap={(alert) => {
            setActiveTab('map');
            setDriverPos({ lat: alert.lat, lng: alert.lng });
            setGpsStatusNote(`Viewing alert: ${alert.roadName}`);
            setNotice(`${alert.title} — ${alert.alternateRouteSummary}`);
          }}
          onNotifyBanner={(msg) => setNotice(msg)}
        />
      ) : (
        <>

      {/* Geofence Approaching Alert Strip (Free Haversine distance) */}
      {approaching.length > 0 && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-950 dark:text-amber-200">
              <BellRing className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              Geofence Proximity Alerts ({approaching.length} stop{approaching.length === 1 ? '' : 's'} within 2 km / ~5 min)
            </div>
            <span className="text-[11px] text-amber-800 dark:text-amber-300">
              Calculated locally via Haversine GPS distance (free tier)
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {approaching.map((m) => (
              <div
                key={m.studentId}
                className="flex items-center gap-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-[#131C31] px-3 py-1.5 text-xs"
              >
                <span className="font-semibold text-slate-900 dark:text-slate-100">{m.studentName}</span>
                <span className="font-mono text-[11px] text-slate-500">
                  {m.distanceKm} km · ~{m.etaMinutes} min
                </span>
                {canAdmin && (
                  <button
                    type="button"
                    disabled={Boolean(alertedIds[m.studentId])}
                    onClick={() => handleSendGeofenceAlert(m.studentName, m.studentId, m.etaMinutes, m.distanceKm)}
                    className="rounded bg-amber-600 hover:bg-amber-700 disabled:bg-emerald-600 text-white px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
                  >
                    {alertedIds[m.studentId] ? 'Alert Sent' : 'Notify Parent'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Driver Live Mobile Mode Cockpit */}
      {driverMobileMode && canAdmin && (
        <section className="rounded-2xl border-2 border-[#3B5BDB] bg-slate-950 text-white p-5 space-y-4 shadow-xl max-w-2xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-blue-300">
                Driver Live Cockpit · Bus #3
              </div>
              <h2 className="text-lg font-bold">Mobile GPS &amp; One-Tap Pickup</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleDeviceGps}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                  deviceGpsTracking ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                <LocateFixed className="w-4 h-4" aria-hidden="true" />
                {deviceGpsTracking ? 'Stop Device GPS' : 'Stream Phone GPS'}
              </button>
              <button
                type="button"
                onClick={handleSimulateMoveTowardNext}
                className="rounded-lg border border-slate-600 hover:bg-slate-800 px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Simulate Move Closer
              </button>
            </div>
          </div>
          <div className="text-xs text-slate-300 font-mono">
            {gpsStatusNote} · {driverPos.lat.toFixed(5)}, {driverPos.lng.toFixed(5)}
          </div>
          <div className="space-y-2.5">
            {students.map((s) => (
              <div
                key={s.id}
                className="rounded-xl bg-slate-900 border border-slate-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold">{s.name} <span className="text-xs font-normal text-slate-400">· {s.grade}</span></div>
                  <div className="text-xs text-slate-400">{s.address}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleUpdateStudentStatus(s.id, 'collected')}
                    className={`px-3 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                      s.status === 'collected' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    Collected
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateStudentStatus(s.id, 'dropped_off')}
                    className={`px-3 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                      s.status === 'dropped_off' ? 'bg-teal-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    Dropped Off
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateStudentStatus(s.id, 'not_collected')}
                    className={`px-3 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                      s.status === 'not_collected' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    Pending
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateStudentStatus(s.id, 'absent')}
                    className={`px-3 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                      s.status === 'absent' ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    Sick / Home
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Super Admin Add Student Form */}
      {showAddStudent && canAdmin && (
        <form onSubmit={handleAddStudent} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-4 shadow-xl">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
            Register Student on Transport Route &amp; GPS Map
          </h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label htmlFor="tr-name" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Student Full Name</label>
              <input
                id="tr-name"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Lerato Mokoena"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="tr-grade" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Grade / Class</label>
              <input
                id="tr-grade"
                required
                value={newGrade}
                onChange={(e) => setNewGrade(e.target.value)}
                placeholder="Grade 8"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="tr-address" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Pickup Address / Location</label>
              <input
                id="tr-address"
                required
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="45 Church Street, Pretoria"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="tr-status" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Initial Status</label>
              <select
                id="tr-status"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as TransportStudentRecord['status'])}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
              >
                <option value="created">Created (Manifest)</option>
                <option value="collected">Collected (Hidden on Map)</option>
                <option value="not_collected">Not Collected Yet</option>
                <option value="dropped_off">Dropped Off Home</option>
                <option value="absent">Sick / Absent (Stays Home)</option>
              </select>
            </div>
            <div>
              <label htmlFor="tr-lat" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Latitude (GPS)</label>
              <input
                id="tr-lat"
                value={newLat}
                onChange={(e) => setNewLat(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="tr-lng" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Longitude (GPS)</label>
              <input
                id="tr-lng"
                value={newLng}
                onChange={(e) => setNewLng(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <span className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Map Avatar Icon</span>
              <div className="flex flex-wrap gap-1.5">
                {AVATAR_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setNewAvatarEmoji(em)}
                    className={`w-8 h-8 rounded-full border text-sm flex items-center justify-center cursor-pointer ${
                      newAvatarEmoji === em
                        ? 'border-[#3B5BDB] bg-blue-50 dark:bg-blue-950/60 ring-2 ring-[#3B5BDB]/30'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                    }`}
                    aria-label={`Choose avatar ${em}`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddStudent(false)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B5BDB] text-white hover:bg-[#324FC4] cursor-pointer"
            >
              Save Student &amp; Add Marker
            </button>
          </div>
        </form>
      )}

      {/* Stats KPI band */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setFilterStatus(filterStatus === 'created' ? 'all' : 'created')}
          className={`text-left rounded-xl border bg-white dark:bg-[#131C31] p-4 cursor-pointer transition-colors ${
            filterStatus === 'created' ? 'border-[#3B5BDB] ring-2 ring-[#3B5BDB]/20' : 'border-slate-200 dark:border-slate-800 hover:border-blue-400'
          }`}
        >
          <div className="text-xs font-medium text-slate-500">Scheduled</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">{counts.created}</div>
        </button>
        <button
          type="button"
          onClick={() => setFilterStatus(filterStatus === 'not_collected' ? 'all' : 'not_collected')}
          className={`text-left rounded-xl border bg-white dark:bg-[#131C31] p-4 cursor-pointer transition-colors ${
            filterStatus === 'not_collected' ? 'border-amber-500 ring-2 ring-amber-500/20' : 'border-slate-200 dark:border-slate-800 hover:border-amber-400'
          }`}
        >
          <div className="text-xs font-medium text-amber-600 dark:text-amber-400">Awaiting Pickup</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300">{counts.not_collected}</div>
        </button>
        <button
          type="button"
          onClick={() => setFilterStatus(filterStatus === 'collected' ? 'all' : 'collected')}
          className={`text-left rounded-xl border bg-white dark:bg-[#131C31] p-4 cursor-pointer transition-colors ${
            filterStatus === 'collected' ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-slate-200 dark:border-slate-800 hover:border-emerald-400'
          }`}
        >
          <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400">On Bus (Hidden)</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">{counts.collected}</div>
        </button>
        <button
          type="button"
          onClick={() => setFilterStatus(filterStatus === 'dropped_off' ? 'all' : 'dropped_off')}
          className={`text-left rounded-xl border bg-white dark:bg-[#131C31] p-4 cursor-pointer transition-colors ${
            filterStatus === 'dropped_off' ? 'border-teal-500 ring-2 ring-teal-500/20' : 'border-slate-200 dark:border-slate-800 hover:border-teal-400'
          }`}
        >
          <div className="text-xs font-medium text-teal-600 dark:text-teal-400">Dropped Off Home</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-300">{counts.dropped_off}</div>
        </button>
        <button
          type="button"
          onClick={() => setFilterStatus(filterStatus === 'absent' ? 'all' : 'absent')}
          className={`text-left rounded-xl border bg-white dark:bg-[#131C31] p-4 cursor-pointer transition-colors ${
            filterStatus === 'absent' ? 'border-rose-500 ring-2 ring-rose-500/20' : 'border-slate-200 dark:border-slate-800 hover:border-rose-400'
          }`}
        >
          <div className="text-xs font-medium text-rose-600 dark:text-rose-400">Sick / Absent</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-300">{counts.absent}</div>
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Google Map & Live GPS View */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Navigation className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              Live Google Maps GPS Tracker (Bus #3 &amp; Student Stops)
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowLiveTraffic((p) => !p)}
                className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer flex items-center gap-1 ${
                  showLiveTraffic
                    ? 'border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <TrafficCone className="w-3 h-3" aria-hidden="true" />
                {showLiveTraffic ? 'Traffic On' : 'Traffic Off'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAltRoutes((p) => !p);
                  setRouteError(null);
                }}
                className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer flex items-center gap-1 ${
                  showAltRoutes
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Route className="w-3 h-3" aria-hidden="true" />
                {showAltRoutes ? 'Hide Routes' : 'Find Better Route'}
              </button>
              {canAdmin && (
                <>
                  <button
                    type="button"
                    onClick={handleToggleDeviceGps}
                    className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex items-center gap-1"
                  >
                    <LocateFixed className="w-3 h-3 text-[#3B5BDB]" aria-hidden="true" />
                    {deviceGpsTracking ? 'Stop Phone GPS' : 'Use Phone GPS'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSimulateMoveTowardNext}
                    className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Simulate Step
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setDriverGpsActive(!driverGpsActive)}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer flex items-center gap-1 ${
                  driverGpsActive ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Radio className={`w-3.5 h-3.5 ${driverGpsActive ? 'animate-pulse' : ''}`} aria-hidden="true" />
                {driverGpsActive ? 'GPS Live' : 'Paused'}
              </button>
            </div>
          </div>

          {showAltRoutes && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 text-xs space-y-2">
              {routeError ? (
                <div className="text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
                  <span>{routeError}</span>
                  <button type="button" onClick={() => setActiveTab('updates')} className="underline font-semibold cursor-pointer shrink-0">
                    Open Incident Detours
                  </button>
                </div>
              ) : routeOptions.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {routeOptions.map((opt) => (
                    <button
                      key={opt.index}
                      type="button"
                      onClick={() => setSelectedRouteIndex(opt.index)}
                      className={`rounded-lg border px-3 py-1.5 text-left cursor-pointer ${
                        selectedRouteIndex === opt.index
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="font-bold">
                        {opt.label} {opt.isFastest ? '· Fastest' : ''}
                      </div>
                      <div className="text-[11px] opacity-90">
                        {opt.durationMinutes} min · {opt.distanceKm} km
                        {opt.savingsMinutesVsFirst > 0 ? ` (saves ${opt.savingsMinutesVsFirst} min)` : ''}
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-slate-600 dark:text-slate-300">Calculating traffic-aware alternate routes…</div>
              )}
            </div>
          )}

          <div className="relative w-full h-[450px] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
            {apiKey ? (
              <APIProvider apiKey={apiKey}>
                <Map
                  defaultCenter={driverPos}
                  defaultZoom={14}
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  className="w-full h-full"
                >
                  <TrafficLayerOverlay enabled={showLiveTraffic} />
                  {(() => {
                    const nextStop =
                      students.find((s) => s.status === 'not_collected' || s.status === 'created') ||
                      students[0];
                    if (!nextStop) return null;
                    return (
                      <AlternativeRoutesOverlay
                        active={showAltRoutes}
                        origin={driverPos}
                        destination={{ lat: nextStop.lat, lng: nextStop.lng }}
                        selectedRouteIndex={selectedRouteIndex}
                        onRoutesComputed={(opts, err) => {
                          setRouteOptions(opts);
                          setRouteError(err);
                          const fastest = opts.find((o) => o.isFastest);
                          if (fastest) setSelectedRouteIndex(fastest.index);
                        }}
                      />
                    );
                  })()}
                  <AdvancedMarker position={driverPos} title="Bus #3 (Driver Live GPS)">
                    <Pin background="#2563EB" glyphColor="#FFFFFF" borderColor="#1E40AF" />
                  </AdvancedMarker>
                  {trafficAlerts
                    .filter((a) => a.status === 'active' && a.kind !== 'better_route')
                    .map((alert) => (
                      <AdvancedMarker
                        key={alert.id}
                        position={{ lat: alert.lat, lng: alert.lng }}
                        title={`${alert.kind.toUpperCase()}: ${alert.title} (${alert.roadName})`}
                        onClick={() => setNotice(`${alert.title} (${alert.roadName}) — ${alert.alternateRouteSummary}`)}
                      >
                        <div className="flex flex-col items-center cursor-pointer">
                          <div className={`w-7 h-7 rounded-full border-2 border-white shadow-md flex items-center justify-center text-white ${
                            alert.severity === 'high' ? 'bg-rose-600' : 'bg-amber-500'
                          }`}>
                            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          </div>
                        </div>
                      </AdvancedMarker>
                    ))}
                  {visibleMapStudents.map((s) => {
                    const meta = statusMeta(s.status);
                    const { avatarUrl, avatarEmoji } = resolveStudentAvatar(s);
                    const firstName = s.name.split(' ')[0];
                    return (
                      <AdvancedMarker
                        key={s.id}
                        position={{ lat: s.lat, lng: s.lng }}
                        title={`${s.name} — ${meta.label}`}
                        onClick={() => setSelectedStudentId(s.id)}
                      >
                        <div className="relative flex flex-col items-center cursor-pointer transition-transform hover:scale-110">
                          <div
                            className={`relative w-11 h-11 rounded-full border-2 ring-2 shadow-lg flex items-center justify-center overflow-hidden ${meta.ringClass}`}
                          >
                            {avatarUrl ? (
                              <img
                                src={avatarUrl}
                                alt={s.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <span className="text-lg leading-none select-none font-bold text-slate-800">
                                {avatarEmoji || getStudentInitials(s.name)}
                              </span>
                            )}
                          </div>
                          {(s.status === 'dropped_off' || s.status === 'absent') && (
                            <span
                              className={`absolute -top-1 -right-1 w-5 h-5 rounded-full border border-white flex items-center justify-center shadow ${meta.badgeClass}`}
                              aria-hidden="true"
                            >
                              <Home className="w-3 h-3" />
                            </span>
                          )}
                          <span className="mt-1 px-1.5 py-0.5 rounded-full bg-white/95 border border-slate-200 shadow-sm text-[10px] font-bold text-slate-900 whitespace-nowrap leading-none">
                            {firstName}
                            {s.status === 'absent'
                              ? ' · Sick'
                              : s.status === 'dropped_off'
                              ? ' · Home'
                              : ''}
                          </span>
                        </div>
                      </AdvancedMarker>
                    );
                  })}
                </Map>
              </APIProvider>
            ) : (
              <div className="flex h-full items-center justify-center bg-slate-100 dark:bg-slate-900 p-6 text-center">
                <div className="space-y-2">
                  <Navigation className="w-8 h-8 text-[#3B5BDB] mx-auto" aria-hidden="true" />
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Google Maps API key not yet loaded in this environment
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    Bus #3: {driverPos.lat.toFixed(4)}, {driverPos.lng.toFixed(4)} · {visibleMapStudents.length} avatars at home · {counts.collected} onboard
                  </p>
                </div>
              </div>
            )}

            {selectedStudent && (
              <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-80 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#131C31]/95 backdrop-blur p-3.5 shadow-xl space-y-2 z-10">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {(() => {
                      const av = resolveStudentAvatar(selectedStudent);
                      const meta = statusMeta(selectedStudent.status);
                      return (
                        <div className={`w-10 h-10 rounded-full border-2 ring-1 flex items-center justify-center overflow-hidden shrink-0 ${meta.ringClass}`}>
                          {av.avatarUrl ? (
                            <img src={av.avatarUrl} alt={selectedStudent.name} referrerPolicy="no-referrer" className="w-full h-full object-cover object-top" />
                          ) : (
                            <span className="text-base font-bold text-slate-800">{av.avatarEmoji || getStudentInitials(selectedStudent.name)}</span>
                          )}
                        </div>
                      );
                    })()}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{selectedStudent.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{selectedStudent.grade} · {selectedStudent.address}</div>
                      <div className="mt-0.5 inline-block text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                        {statusMeta(selectedStudent.status).label}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close student map card"
                    onClick={() => setSelectedStudentId(null)}
                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {canAdmin && (
                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleUpdateStudentStatus(selectedStudent.id, 'collected')}
                      className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-semibold cursor-pointer"
                    >
                      Collect (Hide)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateStudentStatus(selectedStudent.id, 'dropped_off')}
                      className="px-2 py-1 rounded bg-teal-600 text-white text-[10px] font-semibold cursor-pointer"
                    >
                      Drop Off Home
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateStudentStatus(selectedStudent.id, 'absent')}
                      className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-semibold cursor-pointer"
                    >
                      Sick / Home
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-blue-600 inline-block" /> Bus #3</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2 border-amber-500 inline-block" /> Awaiting Pickup</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2 border-teal-600 inline-block" /> Dropped Off Home</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2 border-rose-600 inline-block" /> Sick / Stays Home</span>
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                On Bus ({counts.collected}) hidden from map
              </span>
            </div>
            <div className="font-mono text-[11px]">{gpsStatusNote}</div>
          </div>
        </div>

        {/* Student Manifest */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs flex flex-col">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              Student Manifest ({filteredStudents.length})
            </h2>
            <select
              aria-label="Filter transport manifest status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as typeof filterStatus)}
              className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-[11px]"
            >
              <option value="all">Filter: All</option>
              <option value="created">Scheduled</option>
              <option value="not_collected">Awaiting Pickup</option>
              <option value="collected">On Bus (Hidden)</option>
              <option value="dropped_off">Dropped Off Home</option>
              <option value="absent">Sick / Absent</option>
            </select>
          </div>

          <div className="space-y-3 flex-1 max-h-[440px] overflow-y-auto pr-1">
            {filteredStudents.map((s) => {
              const av = resolveStudentAvatar(s);
              const meta = statusMeta(s.status);
              return (
                <div key={s.id} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-9 h-9 rounded-full border-2 ring-1 flex items-center justify-center overflow-hidden shrink-0 ${meta.ringClass}`}>
                        {av.avatarUrl ? (
                          <img src={av.avatarUrl} alt={s.name} referrerPolicy="no-referrer" className="w-full h-full object-cover object-top" />
                        ) : (
                          <span className="text-sm font-bold text-slate-800">{av.avatarEmoji || getStudentInitials(s.name)}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{s.name}</div>
                        <div className="text-[11px] text-slate-500 truncate">{s.grade} · {s.address}</div>
                        <div className="text-[10px] text-slate-400">
                          {shouldShowStudentAvatarOnMap(s.status) ? 'Avatar visible at home' : 'Hidden from map (on bus)'}
                        </div>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase whitespace-nowrap shrink-0 ${meta.pillClass}`}>
                      {meta.shortBadge}
                    </span>
                  </div>

                  {canAdmin && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/60 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => handleUpdateStudentStatus(s.id, 'collected')}
                        className={`px-2 py-1 rounded text-[10px] font-semibold cursor-pointer ${
                          s.status === 'collected' ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        Collected
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateStudentStatus(s.id, 'dropped_off')}
                        className={`px-2 py-1 rounded text-[10px] font-semibold cursor-pointer ${
                          s.status === 'dropped_off' ? 'bg-teal-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        Dropped Off
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateStudentStatus(s.id, 'not_collected')}
                        className={`px-2 py-1 rounded text-[10px] font-semibold cursor-pointer ${
                          s.status === 'not_collected' ? 'bg-amber-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        Pending
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateStudentStatus(s.id, 'absent')}
                        className={`px-2 py-1 rounded text-[10px] font-semibold cursor-pointer ${
                          s.status === 'absent' ? 'bg-rose-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        Sick / Home
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Parent Absence Request + Auto-Routing Panel */}
      <div className="grid lg:grid-cols-12 gap-6">
        {(isParent || canAdmin) && (
          <form
            onSubmit={handleSubmitAbsenceForm}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3.5 shadow-xs"
          >
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <CalendarX2 className="w-4 h-4 text-rose-500" aria-hidden="true" />
              Submit Absence Request (Auto-Routes to Driver &amp; Teacher)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Instantly marks the learner as Absent on the Loctransie manifest and live map, and alerts both the bus driver and assigned teacher.
            </p>
            <div className="space-y-2.5 text-xs">
              <div>
                <label htmlFor="abs-student" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Student
                </label>
                <select
                  id="abs-student"
                  value={absenceStudentId || students[0]?.id || ''}
                  onChange={(e) => setAbsenceStudentId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.grade})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="abs-date" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Absence Date
                </label>
                <input
                  id="abs-date"
                  type="date"
                  required
                  value={absenceDate}
                  onChange={(e) => setAbsenceDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="abs-reason" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Reason
                </label>
                <input
                  id="abs-reason"
                  required
                  value={absenceReason}
                  onChange={(e) => setAbsenceReason(e.target.value)}
                  placeholder="e.g. Home with flu, doctor appointment…"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-rose-600 hover:bg-rose-700 text-white py-2 text-xs font-semibold cursor-pointer"
            >
              Mark Absent &amp; Notify Driver
            </button>
          </form>
        )}

        <div className={`${isParent || canAdmin ? 'lg:col-span-7' : 'lg:col-span-12'} rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs`}>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Recent Absence Requests ({absenceRequests.length})
          </h2>
          {absenceRequests.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No absence requests logged today. When a parent submits one, the manifest pin turns red immediately.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {absenceRequests.map((req) => (
                <div key={req.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      {req.learnerName} <span className="font-mono font-normal text-slate-500">· {req.date}</span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-400">
                      Submitted by {req.parentName}: {req.reason}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                      req.status === 'acknowledged'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                    }`}>
                      {req.status}
                    </span>
                    {canAdmin && req.status !== 'acknowledged' && (
                      <button
                        type="button"
                        onClick={() => {
                          if (onAcknowledgeAbsence) {
                            onAcknowledgeAbsence(req.id);
                          } else {
                            setLocalAbsences((prev) =>
                              prev.map((a) => (a.id === req.id ? { ...a, status: 'acknowledged' } : a))
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        Acknowledge
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Parent-Driver Secure Chat (PII Protected) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
            Parent-Driver &amp; School Secure Chat
          </h2>
          <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
            Phone numbers &amp; emails blocked
          </span>
        </div>
        {chatError && (
          <div role="alert" className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            {chatError}
          </div>
        )}
        <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-lg p-3 text-xs space-y-1 ${
                msg.role === 'driver'
                  ? 'bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 ml-4'
                  : 'bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mr-4'
              }`}
            >
              <div className="flex items-center justify-between font-semibold text-[11px] text-slate-700 dark:text-slate-300">
                <span>{msg.sender}</span>
                <span className="font-mono text-[10px] text-slate-400">{msg.time}</span>
              </div>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{msg.text}</p>
            </div>
          ))}
        </div>
        <form onSubmit={handleSendMessage} className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
          <input
            required
            value={replyText}
            onChange={(e) => {
              setReplyText(e.target.value);
              if (chatError) setChatError(null);
            }}
            placeholder="Send update to driver or parents (no phone/email)…"
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white p-2.5 text-xs font-semibold cursor-pointer shadow-xs"
            aria-label="Send transport message"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </div>
        </>
      )}
    </div>
  );
};
