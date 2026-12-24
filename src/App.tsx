import React, { useEffect, useMemo, useState } from 'react';
import {
  Home,
  LayoutDashboard,
  BarChart3,
  Rocket,
  BookOpen,
  Users,
  FolderKanban,
  CalendarDays,
  MessageSquare,
  Receipt,
  Trophy,
  Bell,
  SlidersHorizontal,
  ShieldAlert,
  UserCircle,
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
  FileText,
  ClipboardList,
  Building2,
  GraduationCap,
  Video,
  QrCode,
  FileSpreadsheet,
  HeartHandshake,
  Smartphone,
  Sparkles,
  DollarSign,
  Bus,
  Utensils,
  Layers,
  ExternalLink,
  Settings2,
} from 'lucide-react';
import type {
  AppStateData,
  BranchRecord,
  ContentItem,
  CustomModuleEntry,
  FormSubmissionRecord,
  HomePageTheme,
  NavSection,
  PlatformSettings,
  RoleKey,
  SchoolOrganization,
  SteamApp,
  UserRecord,
} from './types/steamhub';
import {
  REGION_TO_BRANCH_ID,
  ROLE_LABELS,
  canAllocateCoursesOrModules,
  canAllocateLearners,
  canUserAccessSection,
  getAllAvailableCourses,
  getAllAvailableRegions,
  getEffectiveSections,
  getLinkedLearnerIds,
  isAddonEnabled,
  isAdminRole,
  isCourseAssignedToTeacher,
  isLearnerLinkedToActor,
  isSafeActionTarget,
  isSuperAdmin,
  resolveScopedBranchId,
  resolveUserBranchId,
} from './utils/rbac';
import { COURSES } from './data/seedData';
import {
  DEFAULT_BRAND_LOGO,
  HOME_THEME_EDITORIAL_IMAGE,
  HOME_THEME_MIDNIGHT_IMAGE,
} from './data/defaultSiteConfig';
import {
  loadLastUserId,
  loadThemePreference,
  loadWorkspaceState,
  saveLastUserId,
  saveThemePreference,
  saveWorkspaceState,
} from './utils/storage';
import { useOnlineStatus, usePushNotifications } from './hooks/usePWA';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, signOutFirebase, syncFirebaseUserProfile } from './lib/firebase';
import { getAuthHeaders } from './lib/authHeaders';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { Avatar } from './components/Avatar';
import { LoginView, type AuthenticatedServerUser } from './components/LoginView';
import { SteamHubAssistant } from './components/SteamHubAssistant';
import { WhatsAppWidget } from './components/WhatsAppWidget';
import { ScreenGuardOverlay } from './components/ScreenGuardOverlay';
import { HomePageView } from './components/HomePageView';
import { CustomPageView } from './components/CustomPageView';
import { CustomModuleView } from './components/CustomModuleView';
import { FormsDirectoryView } from './components/CustomFormRenderer';
import { AdminSettingsView } from './components/AdminSettingsView';
import { OverviewView } from './components/OverviewView';
import { AdminAnalyticsView } from './components/AdminAnalyticsView';
import { InnovatorHubView } from './components/InnovatorHubView';
import { ContentLibraryView } from './components/ContentLibraryView';
import { UsersAdminView } from './components/UsersAdminView';
import { NotificationsView } from './components/NotificationsView';
import { ProfileView } from './components/ProfileView';
import { BranchesView } from './components/BranchesView';
import { MobileAppView } from './components/MobileAppView';
import { OnlineCoursesView } from './components/OnlineCoursesView';
import { QrAttendanceView } from './components/QrAttendanceView';
import { LiveClassesView } from './components/LiveClassesView';
import { CbseExamsView } from './components/CbseExamsView';
import { BehaviourRecordsView } from './components/BehaviourRecordsView';
import { SchoolPortalView } from './components/SchoolPortalView';
import { WhatsAppAlertsView } from './components/WhatsAppAlertsView';
import { AiLessonPlannerView } from './components/AiLessonPlannerView';
import { FinanceAccountingView } from './components/FinanceAccountingView';
import { StudentPortfolioView } from './components/StudentPortfolioView';
import { ReportCardsView } from './components/ReportCardsView';
import { StaffPayrollView } from './components/StaffPayrollView';
import { ParentBookingView } from './components/ParentBookingView';
import {
  DEFAULT_TRANSPORT_STUDENTS,
  LoctransieTransportView,
} from './components/LoctransieTransportView';
import { CanteenWalletView } from './components/CanteenWalletView';
import { SmartTimetableView } from './components/SmartTimetableView';
import { DigitalLibraryView } from './components/DigitalLibraryView';
import { AlumniMentorshipView } from './components/AlumniMentorshipView';
import { TutorMarketplaceView } from './components/TutorMarketplaceView';
import { PageCustomBanner, PageCustomizeModal } from './components/PageCustomizeModal';
import {
  DEFAULT_CURRICULUM_FRAMEWORKS,
  DEFAULT_DIGITAL_BOOKS,
  DEFAULT_SMART_TIMETABLES,
  applySidebarNavOverrides,
} from './utils/schoolFeatures';
import {
  AuditLogView,
  BillingView,
  GroupsView,
  LeaderboardView,
  MeetingsView,
  MessagesView,
} from './components/SecondaryViews';

const NAV_META: Record<NavSection, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  home: { label: 'Home Page', icon: Home },
  overview: { label: 'Overview', icon: LayoutDashboard },
  school_portal: { label: 'My School', icon: Building2 },
  branches: { label: 'Branches', icon: Building2 },
  analytics: { label: 'Analytics', icon: BarChart3 },
  hub: { label: 'Innovator Hub', icon: Rocket },
  content: { label: 'Content', icon: BookOpen },
  courses: { label: 'Online Courses', icon: GraduationCap },
  live_classes: { label: 'Live Classes', icon: Video },
  attendance: { label: 'QR Attendance', icon: QrCode },
  cbse_exams: { label: 'CBSE Exams', icon: FileSpreadsheet },
  behaviour: { label: 'Behaviour', icon: HeartHandshake },
  whatsapp_alerts: { label: 'WhatsApp Alerts', icon: MessageSquare },
  ai_lessons: { label: 'AI Lesson Planner', icon: Sparkles },
  finance_accounting: { label: 'Finance & Tuition', icon: DollarSign },
  student_portfolio: { label: 'Student Portfolio', icon: Trophy },
  report_cards: { label: 'Report Cards', icon: FileSpreadsheet },
  staff_payroll: { label: 'Staff Payroll', icon: Users },
  parent_booking: { label: 'Parent Bookings', icon: CalendarDays },
  transport_tracker: { label: 'Loctransie Transport', icon: Bus },
  canteen_wallet: { label: 'Canteen Wallet', icon: Utensils },
  smart_timetable: { label: 'Smart Timetable', icon: CalendarDays },
  digital_library: { label: 'Digital Library', icon: BookOpen },
  alumni_mentorship: { label: 'Alumni & Mentors', icon: GraduationCap },
  tutor_marketplace: { label: 'Tutors & Volunteers', icon: HeartHandshake },
  mobile_app: { label: 'Mobile App', icon: Smartphone },
  pages: { label: 'Custom Pages', icon: FileText },
  custom_module: { label: 'Workspace Modules', icon: Layers },
  forms: { label: 'Campus Forms', icon: ClipboardList },
  groups: { label: 'Groups', icon: FolderKanban },
  users: { label: 'Users & RBAC', icon: Users },
  meetings: { label: 'Meetings', icon: CalendarDays },
  messages: { label: 'Messages', icon: MessageSquare },
  billing: { label: 'Billing', icon: Receipt },
  leaderboard: { label: 'Leaderboard', icon: Trophy },
  notifications: { label: 'Notifications', icon: Bell },
  settings: { label: 'Settings & Addons', icon: SlidersHorizontal },
  audit: { label: 'Audit log', icon: ShieldAlert },
  profile: { label: 'Profile', icon: UserCircle },
};

function SteamHubApp() {
  const [data, setData] = useState<AppStateData>(() => loadWorkspaceState());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [activeUserId, setActiveUserId] = useState<string | null>(() => loadLastUserId());
  const [rolePreview, setRolePreview] = useState<RoleKey | null>(null);
  const [customRolePreview, setCustomRolePreview] = useState<string | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('all');
  const [section, setSection] = useState<NavSection>('overview');
  const [selectedCustomPageId, setSelectedCustomPageId] = useState<string | null>(null);
  const [selectedCustomModuleId, setSelectedCustomModuleId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hasServerAuth, setHasServerAuth] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [pageCustomizeOpen, setPageCustomizeOpen] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const isOnline = useOnlineStatus();
  const { permission: pushPermission, requestPermission, sendNativePushNotification } =
    usePushNotifications();

  // Persist workspace locally for seamless offline support
  useEffect(() => {
    saveWorkspaceState(data);
  }, [data]);

  // Apply Tailwind class-based dark mode cleanly
  useEffect(() => {
    saveThemePreference(theme);
  }, [theme]);

  // Restore Firebase Authentication session when present
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) return;
      try {
        const synced = await syncFirebaseUserProfile(fbUser);
        setData((prev) => {
          const exists = prev.users.find((u) => u.id === synced.id);
          if (exists) {
            return {
              ...prev,
              users: prev.users.map((u) =>
                u.id === synced.id ? { ...u, ...synced, lastActiveAt: new Date().toISOString() } : u
              ),
            };
          }
          return { ...prev, users: [synced, ...prev.users] };
        });
        setActiveUserId(synced.id);
        saveLastUserId(synced.id);
        setHasServerAuth(true);
      } catch {
        // Keep existing local session if Firestore rules reject profile sync
      }
    });
    return unsubscribe;
  }, []);

  // Attempt to restore an active server session on mount
  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/session', { credentials: 'same-origin' })
      .then(async (resp) => {
        if (!resp.ok || cancelled) return;
        const payload = await resp.json().catch(() => null);
        const srv = payload?.authenticated ? (payload?.user as AuthenticatedServerUser | undefined) : undefined;
        if (srv && !cancelled) {
          setData((prev) => {
            const exists = prev.users.find((u) => u.id === srv.uid || u.username === srv.username);
            setHasServerAuth(true);
            if (exists) {
              setActiveUserId(exists.id);
              saveLastUserId(exists.id);
              return prev;
            }
            const created: UserRecord = {
              id: srv.uid,
              username: srv.username,
              displayName: srv.displayName,
              email: srv.email,
              role: srv.role,
              status: srv.status,
              region: srv.region,
              avatarEmoji: '🌟',
              points: 0,
              streakDays: 1,
              courseIds: ['Coding Foundations'],
              appIds: ['makecode', 'scratch', 'tinkercad'],
              linkedLearnerIds: [],
              lastActiveAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
            };
            setActiveUserId(created.id);
            saveLastUserId(created.id);
            return { ...prev, users: [created, ...prev.users] };
          });
        }
      })
      .catch(() => {
        // Offline or no active cookie; keep local session cleanly
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Hydrate shared Home Page & Settings from server when newer
  useEffect(() => {
    let cancelled = false;
    fetch('/api/site-config', { credentials: 'same-origin' })
      .then(async (resp) => {
        if (!resp.ok || cancelled) return;
        const payload = await resp.json().catch(() => null);
        const srvCfg = payload?.config as PlatformSettings | undefined;
        if (srvCfg && !cancelled) {
          setData((prev) => {
            if (!prev.siteConfig?.updatedAt || srvCfg.updatedAt > prev.siteConfig.updatedAt) {
              return { ...prev, siteConfig: srvCfg };
            }
            return prev;
          });
        }
      })
      .catch(() => {
        // Offline or unreachable server; local workspace siteConfig remains active
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Hydrate registered schools from server when authenticated
  useEffect(() => {
    if (!hasServerAuth) return;
    let cancelled = false;
    getAuthHeaders()
      .then((headers) => fetch('/api/schools', { headers, credentials: 'same-origin' }))
      .then(async (resp) => {
        if (!resp.ok || cancelled) return;
        const payload = await resp.json().catch(() => null);
        if (Array.isArray(payload?.schools) && payload.schools.length > 0 && !cancelled) {
          setData((prev) => {
            const incoming = payload.schools as SchoolOrganization[];
            const byId = new Map(prev.schools.map((s) => [s.id, s]));
            for (const s of incoming) {
              byId.set(s.id, s);
            }
            return { ...prev, schools: [...byId.values()] };
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [hasServerAuth]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const activeUser = useMemo(
    () => data.users.find((u) => u.id === activeUserId) || null,
    [data.users, activeUserId]
  );

  const activeCustomRole = useMemo(() => {
    const customList = data.siteConfig.customRoles || [];
    if (
      activeUser &&
      isAdminRole(activeUser.role) &&
      data.siteConfig.allowInAppRolePreview !== false &&
      customRolePreview
    ) {
      return customList.find((cr) => cr.id === customRolePreview) || null;
    }
    if (activeUser?.customRoleId && !rolePreview) {
      return customList.find((cr) => cr.id === activeUser.customRoleId) || null;
    }
    return null;
  }, [data.siteConfig.customRoles, data.siteConfig.allowInAppRolePreview, activeUser, customRolePreview, rolePreview]);

  const effectiveRole: RoleKey = useMemo(() => {
    if (!activeUser) return 'learner';
    if (
      isAdminRole(activeUser.role) &&
      data.siteConfig.allowInAppRolePreview !== false
    ) {
      if (activeCustomRole && customRolePreview) {
        return activeCustomRole.baseRole;
      }
      if (rolePreview) {
        return rolePreview;
      }
    }
    return activeUser.role;
  }, [activeUser, activeCustomRole, customRolePreview, rolePreview, data.siteConfig.allowInAppRolePreview]);

  const activeSchool = useMemo(() => {
    if (!activeUser) return null;
    return (
      data.schools.find(
        (s) => s.id === activeUser.schoolId || s.ownerUserId === activeUser.id
      ) || null
    );
  }, [data.schools, activeUser]);

  const pricingEnabled = Boolean(data.siteConfig.pricing?.enabled);
  const multiBranchEnabled = isAddonEnabled(data.siteConfig.addons, 'addon-multi-branch');
  const scopedBranchId = resolveScopedBranchId(
    effectiveRole,
    activeUser,
    selectedBranchId,
    multiBranchEnabled
  );
  const activeBranchLabel = useMemo(() => {
    if (scopedBranchId === 'all') return 'All Campuses';
    return data.branches.find((b) => b.id === scopedBranchId)?.name || 'Assigned Campus';
  }, [scopedBranchId, data.branches]);

  const navSections = useMemo(
    () =>
      getEffectiveSections(
        effectiveRole,
        activeUser,
        data.siteConfig.addons,
        activeSchool,
        pricingEnabled,
        data.siteConfig.customRoles,
        customRolePreview
      ),
    [
      effectiveRole,
      activeUser,
      data.siteConfig.addons,
      activeSchool,
      pricingEnabled,
      data.siteConfig.customRoles,
      customRolePreview,
    ]
  );
  const availableRegions = useMemo(
    () => getAllAvailableRegions(data.siteConfig, data.branches),
    [data.siteConfig, data.branches]
  );
  const availableCourses = useMemo(
    () => getAllAvailableCourses(data.siteConfig),
    [data.siteConfig]
  );
  const orderedNavSections = useMemo(
    () =>
      applySidebarNavOverrides(
        navSections,
        data.siteConfig.sidebarNavOverrides,
        isAdminRole(effectiveRole)
      ),
    [navSections, data.siteConfig.sidebarNavOverrides, effectiveRole]
  );

  const getNavLabel = (key: NavSection) =>
    data.siteConfig.sidebarNavOverrides?.[key]?.label?.trim() || NAV_META[key].label;

  const sidebarPinnedPages = useMemo(() => {
    if (!navSections.includes('pages')) return [];
    return (data.siteConfig.customPages || []).filter((pg) => {
      if (!pg.published || !pg.showInSidebar) return false;
      if (isAdminRole(effectiveRole) || pg.allowedRoles === 'all') return true;
      return pg.allowedRoles.includes(effectiveRole);
    });
  }, [navSections, data.siteConfig.customPages, effectiveRole]);

  const customModulesEnabledGlobally =
    data.siteConfig.infrastructure?.featureFlags?.enableCustomModules !== false;

  const sidebarPinnedModules = useMemo(() => {
    if (!customModulesEnabledGlobally || !navSections.includes('custom_module')) return [];
    return (data.siteConfig.customModules || []).filter((mod) => {
      if (!mod.enabled || !mod.showInSidebar) return false;
      if (isSuperAdmin(effectiveRole) || mod.allowedRoles === 'all') return true;
      return mod.allowedRoles.includes(effectiveRole);
    });
  }, [
    customModulesEnabledGlobally,
    navSections,
    data.siteConfig.customModules,
    effectiveRole,
  ]);

  const sidebarCustomLinks = useMemo(() => {
    return (data.siteConfig.infrastructure?.customNavLinks || []).filter((lnk) => {
      if (!isSafeActionTarget(lnk.target)) return false;
      if (isSuperAdmin(effectiveRole) || lnk.allowedRoles === 'all') return true;
      return lnk.allowedRoles.includes(effectiveRole);
    });
  }, [data.siteConfig.infrastructure?.customNavLinks, effectiveRole]);

  // Keep active section allowed for current role, addon config, school plan, and per-user access limits
  useEffect(() => {
    if (
      activeUser &&
      !canUserAccessSection(
        effectiveRole,
        section,
        activeUser,
        data.siteConfig.addons,
        activeSchool,
        pricingEnabled,
        data.siteConfig.customRoles,
        customRolePreview
      )
    ) {
      setSection(navSections[0] || 'home');
    }
  }, [
    activeUser,
    effectiveRole,
    section,
    data.siteConfig.addons,
    activeSchool,
    pricingEnabled,
    data.siteConfig.customRoles,
    customRolePreview,
    navSections,
  ]);

  const appendAudit = (action: string, target: string, detail: string) => {
    if (!activeUser) return;
    setData((prev) => ({
      ...prev,
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          actorId: activeUser.id,
          actorName: activeUser.displayName,
          action,
          target,
          detail,
          createdAt: new Date().toISOString(),
        },
        ...prev.auditLogs,
      ].slice(0, 60),
    }));
  };

  const appendNotification = (
    title: string,
    body: string,
    targetRole: 'all' | RoleKey = 'all',
    severity: 'info' | 'success' | 'warning' = 'info'
  ) => {
    if (!activeUser) return;
    setData((prev) => ({
      ...prev,
      notifications: [
        {
          id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          body,
          targetRole,
          targetRegion: activeUser.region,
          severity,
          senderId: activeUser.id,
          senderName: activeUser.displayName,
          readBy: [],
          createdAt: new Date().toISOString(),
        },
        ...prev.notifications,
      ].slice(0, 80),
    }));
    sendNativePushNotification(title, body);
  };

  const recordOfflineQueue = (
    type: AppStateData['offlineQueue'][number]['type'],
    label: string,
    payload: Record<string, unknown>
  ) => {
    if (isOnline) return;
    setData((prev) => ({
      ...prev,
      offlineQueue: [
        {
          id: `oq-${Date.now()}`,
          type,
          label,
          payload,
          createdAt: new Date().toISOString(),
        },
        ...prev.offlineQueue,
      ],
    }));
  };

  const handleSyncNow = () => {
    if (!isOnline) {
      showToast('Still offline. Changes remain safely stored on this device.');
      return;
    }
    const count = data.offlineQueue.length;
    setData((prev) => ({ ...prev, offlineQueue: [] }));
    showToast(count > 0 ? `Synced ${count} offline change${count === 1 ? '' : 's'}.` : 'All cached content is up to date.');
  };

  const handleServerAuthSuccess = (srv: AuthenticatedServerUser) => {
    setData((prev) => {
      const existing = prev.users.find((u) => u.id === srv.uid || u.username === srv.username);
      if (existing) {
        return {
          ...prev,
          users: prev.users.map((u) =>
            u.id === existing.id ? { ...u, lastActiveAt: new Date().toISOString() } : u
          ),
        };
      }
      const nextUser: UserRecord = {
        id: srv.uid,
        username: srv.username,
        displayName: srv.displayName,
        email: srv.email,
        role: srv.role,
        status: srv.status,
        region: srv.region,
        ...(srv.schoolId ? { schoolId: srv.schoolId } : {}),
        avatarEmoji: '🚀',
        points: 0,
        streakDays: 1,
        courseIds: ['Coding Foundations'],
        appIds: ['makecode', 'scratch', 'tinkercad', 'codeorg'],
        linkedLearnerIds: [],
        lastActiveAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      return { ...prev, users: [nextUser, ...prev.users] };
    });
    const matched = data.users.find((u) => u.id === srv.uid || u.username === srv.username);
    const chosenId = matched?.id || srv.uid;
    setActiveUserId(chosenId);
    saveLastUserId(chosenId);
    setHasServerAuth(true);
    setRolePreview(null);
    setCustomRolePreview(null);
    setSection('overview');
  };

  const handleSchoolRegistered = (payload: {
    school: SchoolOrganization;
    primaryBranch: BranchRecord;
    user: UserRecord;
    serverAuthed: boolean;
  }) => {
    setData((prev) => ({
      ...prev,
      schools: [payload.school, ...prev.schools.filter((s) => s.id !== payload.school.id)],
      branches: [payload.primaryBranch, ...prev.branches],
      users: [payload.user, ...prev.users.filter((u) => u.id !== payload.user.id)],
    }));
    setActiveUserId(payload.user.id);
    saveLastUserId(payload.user.id);
    setHasServerAuth(payload.serverAuthed);
    setRolePreview(null);
    setCustomRolePreview(null);
    setSection('school_portal');
    showToast(`Welcome, ${payload.school.name}! School workspace activated.`);
  };

  const handleFirebaseAuthSuccess = (user: UserRecord) => {
    setData((prev) => {
      const existing = prev.users.find((u) => u.id === user.id || u.email === user.email);
      if (existing) {
        return {
          ...prev,
          users: prev.users.map((u) =>
            u.id === existing.id ? { ...u, ...user, lastActiveAt: new Date().toISOString() } : u
          ),
        };
      }
      return { ...prev, users: [user, ...prev.users] };
    });
    setActiveUserId(user.id);
    saveLastUserId(user.id);
    setHasServerAuth(true);
    setRolePreview(null);
    setCustomRolePreview(null);
    setSection(isAdminRole(user.role) ? 'analytics' : 'overview');
  };

  const handleDemoSignIn = (role: RoleKey) => {
    const match = data.users.find((u) => u.role === role && u.status === 'active') || data.users[0];
    setActiveUserId(match.id);
    saveLastUserId(match.id);
    setHasServerAuth(false);
    setRolePreview(null);
    setCustomRolePreview(null);
    setSection(isAdminRole(role) ? 'analytics' : 'overview');
  };

  const handleLogout = async () => {
    await signOutFirebase().catch(() => {});
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
    setActiveUserId(null);
    saveLastUserId(null);
    setHasServerAuth(false);
    setRolePreview(null);
    setCustomRolePreview(null);
    setSection('overview');
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleNavigate = (target: NavSection) => {
    setSection(target);
    setMobileMenuOpen(false);
    if (activeUser) {
      setData((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.userId === activeUser.id && s.status !== 'revoked'
            ? { ...s, currentView: NAV_META[target].label, lastActiveAt: new Date().toISOString() }
            : s
        ),
      }));
    }
  };

  const saveSiteConfig = (nextConfig: PlatformSettings, auditLabel: string) => {
    setData((prev) => ({ ...prev, siteConfig: nextConfig }));
    appendAudit('Updated platform settings', auditLabel, 'Saved settings, theme, addons, or capture rules.');
    if (!hasServerAuth && !auth.currentUser) {
      return;
    }
    getAuthHeaders({ 'Content-Type': 'application/json' })
      .then((headers) =>
        fetch('/api/site-config', {
          method: 'PUT',
          headers,
          credentials: 'same-origin',
          body: JSON.stringify(nextConfig),
        })
      )
      .catch(() => {
        // Local storage state stays updated even offline
      });
  };

  const handleQuickSwitchHomeTheme = (nextTheme: HomePageTheme) => {
    const curr = data.siteConfig;
    const editorialArt = curr.homePage.editorialThemeImageUrl || HOME_THEME_EDITORIAL_IMAGE;
    const midnightArt = curr.homePage.midnightThemeImageUrl || HOME_THEME_MIDNIGHT_IMAGE;
    const swapHero =
      curr.homePage.heroImageUrl === HOME_THEME_EDITORIAL_IMAGE ||
      curr.homePage.heroImageUrl === HOME_THEME_MIDNIGHT_IMAGE ||
      curr.homePage.heroImageUrl === editorialArt ||
      curr.homePage.heroImageUrl === midnightArt;
    const nextConfig: PlatformSettings = {
      ...curr,
      homePage: {
        ...curr.homePage,
        theme: nextTheme,
        heroImageUrl: swapHero
          ? nextTheme === 'midnight'
            ? midnightArt
            : editorialArt
          : curr.homePage.heroImageUrl,
        updatedAt: new Date().toISOString(),
      },
      updatedAt: new Date().toISOString(),
    };
    saveSiteConfig(
      nextConfig,
      `Switched Home theme to ${nextTheme === 'midnight' ? 'Midnight Innovation Lab' : 'Editorial Studio Light'}`
    );
    showToast(`Home Page theme switched to ${nextTheme === 'midnight' ? 'Midnight Lab' : 'Editorial Studio'}.`);
  };

  const guardAddonEnabled = isAddonEnabled(data.siteConfig.addons, 'addon-screen-guard');
  const assistantAddonEnabled = isAddonEnabled(data.siteConfig.addons, 'addon-gemini-assistant');
  const whatsappAddonEnabled = isAddonEnabled(data.siteConfig.addons, 'addon-whatsapp-chat');
  const viewerLabel = activeUser
    ? `${activeUser.displayName} · ${activeUser.email} · ${activeUser.region}`
    : `${data.siteConfig.brandName} Visitor`;

  const recordFormSubmission = (record: FormSubmissionRecord) => {
    setData((prev) => ({
      ...prev,
      formSubmissions: [record, ...prev.formSubmissions].slice(0, 200),
    }));
    appendAudit('Submitted form', record.formTitle, `Recorded submission by ${record.submittedBy}.`);
    showToast(`Submitted "${record.formTitle}".`);
  };

  if (!activeUser) {
    return (
      <>
        <ScreenGuardOverlay
          security={data.siteConfig.security}
          addonEnabled={guardAddonEnabled}
          isAuthenticated={false}
          viewerLabel={viewerLabel}
        />
        <LoginView
          theme={theme}
          siteConfig={data.siteConfig}
          branches={data.branches}
          onToggleTheme={handleToggleTheme}
          onFirebaseAuthSuccess={handleFirebaseAuthSuccess}
          onServerAuthSuccess={handleServerAuthSuccess}
          onDemoSignIn={handleDemoSignIn}
          onSchoolRegistered={handleSchoolRegistered}
        />
      </>
    );
  }

  const unreadNotifCount = data.notifications.filter(
    (n) =>
      (isAdminRole(effectiveRole) || n.targetRole === 'all' || n.targetRole === effectiveRole) &&
      !n.readBy.includes(activeUser.id)
  ).length;
  const canUseAssistant =
    assistantAddonEnabled &&
    (activeCustomRole
      ? activeCustomRole.canUseAssistant
      : isAdminRole(effectiveRole) ||
        activeUser.role !== effectiveRole ||
        activeUser.accessPolicy?.canUseAssistant !== false);

  return (
    <div className="min-h-screen flex overflow-x-clip bg-[#F6F7FA] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Mobile backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              const dashboardHome: NavSection = navSections.includes('overview')
                ? 'overview'
                : navSections[0] || 'home';
              handleNavigate(dashboardHome);
            }}
            aria-label={`Go to ${data.siteConfig.brandName} Dashboard Home`}
            className="flex items-center gap-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40 cursor-pointer"
          >
            <img
              src={data.siteConfig.brandLogoUrl || DEFAULT_BRAND_LOGO}
              alt={data.siteConfig.brandName}
              referrerPolicy="no-referrer"
              className="h-11 w-auto max-w-[180px] object-contain"
            />
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg lg:hidden text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
          {orderedNavSections.map((key) => {
            const meta = NAV_META[key];
            const Icon = meta.icon;
            const active = section === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleNavigate(key)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#3B5BDB] text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{getNavLabel(key)}</span>
                </span>
                {key === 'notifications' && unreadNotifCount > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-white/90' : 'text-[#3B5BDB] dark:text-[#6384FF]'
                    }`}
                  >
                    {unreadNotifCount}
                  </span>
                )}
              </button>
            );
          })}

          {sidebarPinnedModules.length > 0 && (
            <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
              <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Modules &amp; Functionality
              </div>
              {sidebarPinnedModules.map((mod) => {
                const active =
                  section === 'custom_module' &&
                  (selectedCustomModuleId === mod.id ||
                    (!selectedCustomModuleId && sidebarPinnedModules[0]?.id === mod.id));
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => {
                      setSelectedCustomModuleId(mod.id);
                      handleNavigate('custom_module');
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#3B5BDB]/10 text-[#3B5BDB] dark:text-[#7BA0FF]'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{mod.navLabel || mod.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {sidebarCustomLinks.length > 0 && (
            <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
              <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Quick Shortcuts
              </div>
              {sidebarCustomLinks.map((lnk) =>
                lnk.target.startsWith('#section:') ? (
                  <button
                    key={lnk.id}
                    type="button"
                    onClick={() => handleNavigate(lnk.target.slice('#section:'.length) as NavSection)}
                    className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{lnk.label}</span>
                  </button>
                ) : (
                  <a
                    key={lnk.id}
                    href={lnk.target}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{lnk.label}</span>
                  </a>
                )
              )}
            </div>
          )}

          {sidebarPinnedPages.length > 0 && (
            <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
              <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Pinned Pages
              </div>
              {sidebarPinnedPages.map((pg) => {
                const active = section === 'pages' && selectedCustomPageId === pg.id;
                return (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => {
                      setSelectedCustomPageId(pg.id);
                      handleNavigate('pages');
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#3B5BDB]/10 text-[#3B5BDB] dark:text-[#7BA0FF]'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{pg.navLabel || pg.title}</span>
                  </button>
                );
              })}
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <button
            type="button"
            onClick={() => handleNavigate('profile')}
            className="w-full flex items-center gap-3 text-left rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Avatar
              name={activeUser.displayName}
              emoji={activeUser.avatarEmoji}
              src={activeUser.avatarUrl}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeUser.displayName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {activeUser.customRoleId
                  ? data.siteConfig.customRoles?.find((cr) => cr.id === activeUser.customRoleId)?.name ||
                    ROLE_LABELS[activeUser.role]
                  : ROLE_LABELS[activeUser.role]}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="p-2 rounded-lg lg:hidden text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {getNavLabel(section)}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {multiBranchEnabled && isSuperAdmin(effectiveRole) && (
              <select
                aria-label="Switch active branch"
                value={scopedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="hidden sm:block rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="all">Branch: All Campuses (Head Office)</option>
                {data.branches.map((br) => (
                  <option key={br.id} value={br.id}>
                    {br.name} ({br.code})
                  </option>
                ))}
              </select>
            )}

            {multiBranchEnabled && !isSuperAdmin(effectiveRole) && (
              <span className="hidden md:inline-block text-xs font-medium text-slate-500 dark:text-slate-400 px-2">
                Branch: {activeBranchLabel}
              </span>
            )}

            {isAdminRole(activeUser.role) && data.siteConfig.allowInAppRolePreview !== false && (
              <select
                aria-label="Preview workspace as role"
                value={customRolePreview ? `custom:${customRolePreview}` : effectiveRole}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.startsWith('custom:')) {
                    setCustomRolePreview(val.slice('custom:'.length));
                    setRolePreview(null);
                  } else {
                    setCustomRolePreview(null);
                    setRolePreview(val as RoleKey);
                  }
                }}
                className="hidden sm:block rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <optgroup label="Standard Roles">
                  {Object.entries(ROLE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      View as: {label}
                    </option>
                  ))}
                </optgroup>
                {(data.siteConfig.customRoles?.length || 0) > 0 && (
                  <optgroup label="Custom Roles">
                    {data.siteConfig.customRoles!.map((cr) => (
                      <option key={cr.id} value={`custom:${cr.id}`}>
                        View as: {cr.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            )}

            <PWAInstallButton compact />

            <button
              type="button"
              onClick={() => handleNavigate('notifications')}
              aria-label="Open notifications"
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#3B5BDB] text-white text-[10px] font-mono font-semibold flex items-center justify-center">
                  {unreadNotifCount}
                </span>
              )}
            </button>

            {isAdminRole(effectiveRole) && (
              <button
                type="button"
                onClick={() => setPageCustomizeOpen(true)}
                aria-label={`Page settings for ${getNavLabel(section)}`}
                title="Customize sidebar menu, rename dropdowns & add custom items"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Settings2 className="w-3.5 h-3.5 text-[#3B5BDB]" aria-hidden="true" />
                <span className="hidden md:inline">Page Settings</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {gmpQuotaExceeded && (
            <div
              role="alert"
              className="sticky top-16 z-30 mb-4 rounded-xl border border-amber-400 bg-amber-50 dark:bg-amber-950/80 dark:border-amber-700 px-4 py-2.5 text-xs font-medium text-amber-950 dark:text-amber-100 flex flex-wrap items-center justify-between gap-2"
            >
              <span>
                The free Google Maps quota for this app has been exceeded. Maps may not display until usage resets or billing is enabled.
              </span>
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline whitespace-nowrap"
              >
                Learn more
              </a>
            </div>
          )}

          {data.siteConfig.infrastructure?.featureFlags?.readOnlyMaintenanceMode && (
            <div
              role="note"
              className="mb-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 text-xs font-medium text-amber-950 dark:text-amber-200"
            >
              Read-only maintenance mode is active ({data.siteConfig.infrastructure.environmentLabel}). Contact {data.siteConfig.supportEmail} before making production roster updates.
            </div>
          )}

          {data.siteConfig.maintenanceBannerEnabled && data.siteConfig.maintenanceBannerText && (
            <div
              role="note"
              className="mb-5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 text-xs font-medium text-amber-950 dark:text-amber-200"
            >
              {data.siteConfig.maintenanceBannerText}
            </div>
          )}

          <PageCustomBanner
            section={section}
            siteConfig={data.siteConfig}
            onNavigate={handleNavigate}
          />

          {section === 'home' && (
            <HomePageView
              siteConfig={data.siteConfig}
              activeSchool={activeSchool}
              content={data.content}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              availableSections={navSections}
              hasServerAuth={hasServerAuth}
              onNavigate={handleNavigate}
              onQuickSwitchTheme={isAdminRole(effectiveRole) ? handleQuickSwitchHomeTheme : undefined}
              onConfigReplaced={
                isSuperAdmin(effectiveRole)
                  ? (nextConfig, auditLabel) => {
                      setData((prev) => ({ ...prev, siteConfig: nextConfig }));
                      appendAudit(
                        'Updated Home Page image',
                        auditLabel,
                        'Replaced Home Page artwork via Super Admin upload.'
                      );
                      showToast(auditLabel);
                    }
                  : undefined
              }
            />
          )}

          {section === 'overview' && (
            <OverviewView
              data={data}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              theme={theme}
              scopedBranchId={scopedBranchId}
              onboardingProgress={data.onboardingProgress?.[activeUser.id] || {}}
              onToggleOnboardingItem={(itemId) => {
                setData((prev) => {
                  const userMap = prev.onboardingProgress?.[activeUser.id] || {};
                  return {
                    ...prev,
                    onboardingProgress: {
                      ...(prev.onboardingProgress || {}),
                      [activeUser.id]: {
                        ...userMap,
                        [itemId]: !userMap[itemId],
                      },
                    },
                  };
                });
              }}
              onDispatchReminder={(title, body) => {
                appendNotification(title, body, 'all', 'warning');
                appendAudit('Sent deadline reminder', title, body);
                showToast('Deadline reminder sent.');
              }}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'school_portal' && isAdminRole(effectiveRole) && (
            <SchoolPortalView
              schools={data.schools}
              activeSchool={activeSchool}
              branches={data.branches}
              users={data.users}
              siteConfig={data.siteConfig}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              onNavigate={handleNavigate}
              onUpgradeSchool={async ({ schoolId, addAddonIds, addExtraBranches, billingCycle }) => {
                if (hasServerAuth) {
                  try {
                    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
                    const resp = await fetch(`/api/schools/${encodeURIComponent(schoolId)}/upgrade`, {
                      method: 'POST',
                      headers,
                      credentials: 'same-origin',
                      body: JSON.stringify({ addAddonIds, addExtraBranches, billingCycle }),
                    });
                    const payload = await resp.json().catch(() => ({}));
                    if (resp.ok && payload.school) {
                      setData((prev) => ({
                        ...prev,
                        schools: prev.schools.map((s) => (s.id === schoolId ? payload.school : s)),
                      }));
                      showToast(`Plan updated (${payload.chargedZar > 0 ? `R${payload.chargedZar} paid` : 'unlocked'}).`);
                      return;
                    }
                  } catch {
                    // Fallback to local state
                  }
                }
                setData((prev) => ({
                  ...prev,
                  schools: prev.schools.map((s) => {
                    if (s.id !== schoolId) return s;
                    const cycle = billingCycle || s.billingCycle;
                    const branchRate =
                      cycle === 'annual'
                        ? prev.siteConfig.pricing.perBranchPriceAnnualZar
                        : prev.siteConfig.pricing.perBranchPriceMonthlyZar;
                    const addonsCost = addAddonIds.reduce((sum, id) => {
                      const a = prev.siteConfig.addons.find((it) => it.id === id);
                      if (!a) return sum;
                      return sum + (cycle === 'annual' ? Number(a.priceAnnualZar ?? 0) : Number(a.priceMonthlyZar ?? 0));
                    }, 0);
                    const total = prev.siteConfig.pricing.enabled ? addonsCost + addExtraBranches * branchRate : 0;
                    return {
                      ...s,
                      billingCycle: cycle,
                      paidAddonIds: [...new Set([...s.paidAddonIds, ...addAddonIds])],
                      extraBranchesPurchased: s.extraBranchesPurchased + addExtraBranches,
                      lastPaymentRef: `UPG-${Date.now().toString(36).toUpperCase()}`,
                      lastPaymentAmountZar: total,
                      paidAt: new Date().toISOString(),
                    };
                  }),
                }));
                appendAudit('Upgraded school subscription', schoolId, `Added ${addAddonIds.length} addons, +${addExtraBranches} branches.`);
                showToast('School features and branch slots unlocked.');
              }}
              onUpdateWebsite={async ({ schoolId, websiteMode, externalWebsiteUrl, customHomePage }) => {
                if (hasServerAuth) {
                  try {
                    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
                    const resp = await fetch(`/api/schools/${encodeURIComponent(schoolId)}/website`, {
                      method: 'PATCH',
                      headers,
                      credentials: 'same-origin',
                      body: JSON.stringify({ websiteMode, externalWebsiteUrl, customHomePage }),
                    });
                    const payload = await resp.json().catch(() => ({}));
                    if (resp.ok && payload.school) {
                      setData((prev) => ({
                        ...prev,
                        schools: prev.schools.map((s) => (s.id === schoolId ? payload.school : s)),
                      }));
                      showToast('School home page / website updated.');
                      return;
                    }
                  } catch {
                    // Fallback to local state
                  }
                }
                setData((prev) => ({
                  ...prev,
                  schools: prev.schools.map((s) =>
                    s.id === schoolId
                      ? { ...s, websiteMode, externalWebsiteUrl, ...(customHomePage ? { customHomePage } : {}) }
                      : s
                  ),
                }));
                appendAudit('Updated school website', schoolId, `Mode: ${websiteMode}`);
                showToast('School home page / website updated.');
              }}
              onCreateSchoolBranch={async ({ schoolId, name, code, region, city, principalName, phone }) => {
                if (hasServerAuth) {
                  try {
                    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
                    const resp = await fetch(`/api/schools/${encodeURIComponent(schoolId)}/branches`, {
                      method: 'POST',
                      headers,
                      credentials: 'same-origin',
                      body: JSON.stringify({ name, code, region, city, principalName, phone }),
                    });
                    const payload = await resp.json().catch(() => ({}));
                    if (resp.ok && payload.branch && payload.school) {
                      setData((prev) => ({
                        ...prev,
                        schools: prev.schools.map((s) => (s.id === schoolId ? payload.school : s)),
                        branches: [...prev.branches, payload.branch],
                      }));
                      showToast(`Added branch "${name}".`);
                      return;
                    }
                  } catch {
                    // Fallback to local state
                  }
                }
                const branchId = `br-${Date.now().toString(36)}`;
                setData((prev) => ({
                  ...prev,
                  branches: [
                    ...prev.branches,
                    {
                      id: branchId,
                      schoolId,
                      code,
                      name,
                      region,
                      city,
                      address: `${city} Campus`,
                      phone,
                      principalName,
                      status: 'active',
                      createdAt: new Date().toISOString(),
                    },
                  ],
                  schools: prev.schools.map((s) =>
                    s.id === schoolId ? { ...s, branchIds: [...s.branchIds, branchId] } : s
                  ),
                }));
                appendAudit('Added school branch', name, `Added ${code} to ${schoolId}.`);
                showToast(`Added branch "${name}".`);
              }}
              onToggleSchoolSubscriptionStatus={(schoolId) => {
                setData((prev) => ({
                  ...prev,
                  schools: prev.schools.map((s) =>
                    s.id === schoolId
                      ? { ...s, subscriptionStatus: s.subscriptionStatus === 'active' ? 'suspended' : 'active' }
                      : s
                  ),
                }));
                showToast('Updated school subscription status.');
              }}
              onApproveOfflineSchool={(schoolId) => {
                setData((prev) => ({
                  ...prev,
                  schools: prev.schools.map((s) =>
                    s.id === schoolId
                      ? {
                          ...s,
                          subscriptionStatus: 'active',
                          paidAt: new Date().toISOString(),
                        }
                      : s
                  ),
                }));
                appendAudit('Approved offline payment', schoolId, 'Activated school subscription after offline payment check.');
                showToast('Offline payment approved — school account activated.');
              }}
            />
          )}

          {section === 'branches' && (
            <BranchesView
              branches={data.branches}
              activeSchool={activeSchool}
              siteConfig={data.siteConfig}
              pricingEnabled={pricingEnabled}
              includedBranches={data.siteConfig.pricing.includedBranches}
              users={data.users}
              invoices={data.invoices}
              attendanceLogs={data.attendanceLogs}
              onlineCourses={data.onlineCourses}
              selectedBranchId={scopedBranchId}
              effectiveRole={effectiveRole}
              onNavigate={handleNavigate}
              onSelectBranch={(brId) => {
                setSelectedBranchId(brId);
                const label = brId === 'all' ? 'All Campuses (Head Office)' : data.branches.find((b) => b.id === brId)?.name || brId;
                showToast(`Switched active branch view to ${label}.`);
              }}
              onUpdateBranchRegions={(branchId, regions) => {
                if (!isAdminRole(effectiveRole) || regions.length === 0) return;
                setData((prev) => ({
                  ...prev,
                  branches: prev.branches.map((b) =>
                    b.id === branchId ? { ...b, region: regions[0], regions } : b
                  ),
                }));
                const target = data.branches.find((b) => b.id === branchId);
                if (target) {
                  appendAudit('Updated branch regions', target.name, `Assigned regions: ${regions.join(', ')}.`);
                }
                showToast('Branch regions updated.');
              }}
              onUpdateBranchBranding={(branchId, branding) => {
                if (!isAdminRole(effectiveRole)) return;
                setData((prev) => ({
                  ...prev,
                  branches: prev.branches.map((b) =>
                    b.id === branchId ? { ...b, ...branding } : b
                  ),
                }));
                const target = data.branches.find((b) => b.id === branchId);
                if (target) {
                  appendAudit(
                    'Updated branch branding',
                    target.name,
                    `Subdomain: ${branding.subdomainSlug || 'none'} · Accent: ${branding.accentColor || 'default'}.`
                  );
                }
                showToast('Branch branding saved.');
              }}
              onAddRegion={(regionName) => {
                const cleaned = regionName.trim();
                if (!cleaned) return;
                const existing = getAllAvailableRegions(data.siteConfig, data.branches);
                if (existing.some((r) => r.toLowerCase() === cleaned.toLowerCase())) return;
                saveSiteConfig(
                  {
                    ...data.siteConfig,
                    customRegions: [...existing, cleaned],
                    updatedAt: new Date().toISOString(),
                  },
                  `Added region "${cleaned}"`
                );
                showToast(`Region "${cleaned}" added across all pages.`);
              }}
              onCreateBranch={(payload) => {
                if (!isAdminRole(effectiveRole)) return;
                const id = `br-${Date.now().toString(36)}`;
                setData((prev) => ({
                  ...prev,
                  branches: [
                    ...prev.branches,
                    {
                      ...payload,
                      id,
                      status: 'active',
                      createdAt: new Date().toISOString(),
                    },
                  ],
                  schools: payload.schoolId
                    ? prev.schools.map((s) =>
                        s.id === payload.schoolId ? { ...s, branchIds: [...s.branchIds, id] } : s
                      )
                    : prev.schools,
                }));
                appendAudit('Created branch', payload.name, `Added campus ${payload.code} (${payload.region}).`);
                showToast(`Branch "${payload.name}" added.`);
              }}
              onToggleBranchStatus={(branchId) => {
                if (!isAdminRole(effectiveRole)) return;
                const target = data.branches.find((b) => b.id === branchId);
                const nextStatus = target?.status === 'active' ? 'inactive' : 'active';
                setData((prev) => ({
                  ...prev,
                  branches: prev.branches.map((b) => (b.id === branchId ? { ...b, status: nextStatus } : b)),
                }));
                if (target) appendAudit('Updated branch status', target.name, `Status set to ${nextStatus}.`);
                showToast(`Branch status set to ${nextStatus}.`);
              }}
              onAssignUserBranch={(userId, branchId) => {
                if (!isAdminRole(effectiveRole)) return;
                const targetUser = data.users.find((u) => u.id === userId);
                const targetBranch = data.branches.find((b) => b.id === branchId);
                setData((prev) => ({
                  ...prev,
                  users: prev.users.map((u) =>
                    u.id === userId
                      ? { ...u, branchId, ...(targetBranch ? { region: targetBranch.region } : {}) }
                      : u
                  ),
                }));
                if (targetUser && targetBranch) {
                  appendAudit('Assigned staff branch', targetUser.displayName, `Scoped strictly to ${targetBranch.name}.`);
                  showToast(`${targetUser.displayName} assigned to ${targetBranch.name}.`);
                }
              }}
            />
          )}

          {section === 'mobile_app' && (
            <MobileAppView
              data={data}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              scopedBranchId={scopedBranchId}
              onPayInvoice={(invoiceId) => {
                setData((prev) => ({
                  ...prev,
                  invoices: prev.invoices.map((i) =>
                    i.id === invoiceId ? { ...i, status: 'paid', paidAt: new Date().toISOString().slice(0, 10) } : i
                  ),
                }));
                appendAudit('Mobile fee payment', invoiceId.toUpperCase(), `Paid via Smart School Mobile App (${activeUser.displayName}).`);
                showToast('Mobile fee payment completed.');
              }}
              onTriggerMobilePush={(title, body) => {
                setData((prev) => ({
                  ...prev,
                  notifications: [
                    {
                      id: `ntf-${Date.now()}`,
                      title,
                      body,
                      targetRole: 'all',
                      targetRegion: activeUser.region,
                      severity: 'info',
                      senderId: activeUser.id,
                      senderName: activeUser.displayName,
                      readBy: [],
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.notifications,
                  ],
                }));
                sendNativePushNotification(title, body);
                showToast('Mobile push notification dispatched.');
              }}
            />
          )}

          {section === 'analytics' && isAdminRole(effectiveRole) && (
            <AdminAnalyticsView
              data={data}
              theme={theme}
              onRevokeSession={(sessionId) => {
                const target = data.sessions.find((s) => s.id === sessionId);
                setData((prev) => ({
                  ...prev,
                  sessions: prev.sessions.map((s) =>
                    s.id === sessionId ? { ...s, status: 'revoked' } : s
                  ),
                }));
                if (target) appendAudit('Revoked session', target.userName, `Ended ${target.device} session (${target.browser}).`);
                showToast('Session revoked.');
              }}
              onRestoreSession={(sessionId) => {
                setData((prev) => ({
                  ...prev,
                  sessions: prev.sessions.map((s) =>
                    s.id === sessionId ? { ...s, status: 'active', lastActiveAt: new Date().toISOString() } : s
                  ),
                }));
                showToast('Session restored.');
              }}
            />
          )}

          {section === 'hub' && (
            <InnovatorHubView
              apps={data.apps}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              theme={theme}
              customCategories={data.siteConfig.customAppCategories}
              onUpdateCategories={(nextCategories) => {
                setData((prev) => ({
                  ...prev,
                  siteConfig: {
                    ...prev.siteConfig,
                    customAppCategories: nextCategories,
                    updatedAt: new Date().toISOString(),
                  },
                }));
                appendAudit('Updated Innovator Hub categories', 'Innovator Hub', `${nextCategories.length} custom categories.`);
                showToast('Updated Innovator Hub categories.');
              }}
              onLaunchApp={(appId) => {
                setData((prev) => ({
                  ...prev,
                  apps: prev.apps.map((a) =>
                    a.id === appId ? { ...a, launchCount: a.launchCount + 1 } : a
                  ),
                }));
              }}
              onAddApp={(
                payload: Omit<SteamApp, 'id' | 'launchCount' | 'weeklyDelta'>,
                customUrl?: string
              ) => {
                const id = `app-${Date.now().toString(36)}`;
                if (customUrl) {
                  getAuthHeaders({ 'Content-Type': 'application/json' })
                    .then((headers) =>
                      fetch('/api/hub/apps', {
                        method: 'POST',
                        headers,
                        credentials: 'same-origin',
                        body: JSON.stringify({
                          id,
                          name: payload.name,
                          url: customUrl,
                          framePolicy: payload.framePolicy || 'direct',
                        }),
                      })
                    )
                    .catch(() => {});
                }
                setData((prev) => ({
                  ...prev,
                  apps: [
                    {
                      ...payload,
                      id,
                      ...(customUrl ? { url: customUrl } : {}),
                      launchCount: 0,
                      weeklyDelta: 0,
                    },
                    ...prev.apps,
                  ],
                }));
                appendAudit('Added STEAM app', payload.name, `Added ${payload.category} tool to Innovator Hub.`);
                showToast(`Added ${payload.name} to Innovator Hub.`);
              }}
              onToggleApp={(appId) => {
                setData((prev) => ({
                  ...prev,
                  apps: prev.apps.map((a) =>
                    a.id === appId ? { ...a, enabled: !a.enabled } : a
                  ),
                }));
              }}
              onDeleteApp={(appId) => {
                const target = data.apps.find((a) => a.id === appId);
                getAuthHeaders()
                  .then((headers) =>
                    fetch(`/api/hub/apps/${encodeURIComponent(appId)}`, {
                      method: 'DELETE',
                      headers,
                      credentials: 'same-origin',
                    })
                  )
                  .catch(() => {});
                setData((prev) => ({
                  ...prev,
                  apps: prev.apps.filter((a) => a.id !== appId),
                }));
                if (target) appendAudit('Deleted STEAM app', target.name, 'Removed tool from launcher.');
                showToast('App removed.');
              }}
              onUpdateApp={(appId, updates, customUrl) => {
                if (customUrl) {
                  getAuthHeaders({ 'Content-Type': 'application/json' })
                    .then((headers) =>
                      fetch(`/api/hub/apps/${encodeURIComponent(appId)}`, {
                        method: 'PATCH',
                        headers,
                        credentials: 'same-origin',
                        body: JSON.stringify({ ...updates, url: customUrl }),
                      })
                    )
                    .catch(() => {});
                }
                setData((prev) => ({
                  ...prev,
                  apps: prev.apps.map((a) =>
                    a.id === appId ? { ...a, ...updates, ...(customUrl ? { url: customUrl } : {}) } : a
                  ),
                }));
                appendAudit('Updated STEAM app', updates.name || appId, 'Updated Innovator Hub service configuration.');
                showToast('App configuration updated.');
              }}
            />
          )}

          {section === 'content' && (
            <ContentLibraryView
              content={data.content}
              submissions={data.submissions}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              siteConfig={data.siteConfig}
              availableRegions={availableRegions}
              onCreateContent={(item: Omit<ContentItem, 'id' | 'views' | 'completions' | 'weeklyDelta' | 'updatedAt'>) => {
                if ((item.kind === 'course' || item.kind === 'video') && !canAllocateCoursesOrModules(effectiveRole)) {
                  showToast('Only administrators can allocate or publish courses.');
                  return;
                }
                if (effectiveRole === 'teacher' && !isCourseAssignedToTeacher('teacher', activeUser, item.courseName)) {
                  showToast('You can only publish content to courses assigned to you.');
                  return;
                }
                const id = `cnt-${Date.now().toString(36)}`;
                setData((prev) => ({
                  ...prev,
                  content: [
                    { ...item, id, views: 1, completions: 0, weeklyDelta: 0, updatedAt: new Date().toISOString() },
                    ...prev.content,
                  ],
                }));
                appendAudit('Published content', item.title, `Added ${item.kind} to ${item.courseName}.`);
                showToast('Content published.');
              }}
              onToggleOffline={(contentId) => {
                setData((prev) => ({
                  ...prev,
                  content: prev.content.map((c) =>
                    c.id === contentId && !c.noDownload && c.kind !== 'video'
                      ? { ...c, offlineSaved: !c.offlineSaved }
                      : c
                  ),
                }));
                recordOfflineQueue('save_lesson', 'Updated offline lesson cache', { contentId });
                showToast('Offline cache updated.');
              }}
              onToggleStatus={(contentId) => {
                const target = data.content.find((c) => c.id === contentId);
                if (!target) return;
                if ((target.kind === 'course' || target.kind === 'video') && !canAllocateCoursesOrModules(effectiveRole)) {
                  return;
                }
                if (effectiveRole === 'teacher' && !isCourseAssignedToTeacher('teacher', activeUser, target.courseName)) {
                  return;
                }
                setData((prev) => ({
                  ...prev,
                  content: prev.content.map((c) =>
                    c.id === contentId
                      ? { ...c, status: c.status === 'published' ? 'draft' : 'published' }
                      : c
                  ),
                }));
              }}
              onDeleteContent={(contentId) => {
                const target = data.content.find((c) => c.id === contentId);
                if (!target) return;
                if ((target.kind === 'course' || target.kind === 'video') && !canAllocateCoursesOrModules(effectiveRole)) {
                  return;
                }
                if (effectiveRole === 'teacher' && !isCourseAssignedToTeacher('teacher', activeUser, target.courseName)) {
                  return;
                }
                setData((prev) => ({
                  ...prev,
                  content: prev.content.filter((c) => c.id !== contentId),
                }));
                if (target.videoId) {
                  getAuthHeaders()
                    .then((headers) =>
                      fetch(`/api/videos/${encodeURIComponent(target.videoId!)}`, {
                        method: 'DELETE',
                        headers,
                        credentials: 'same-origin',
                      })
                    )
                    .catch(() => {});
                }
                appendAudit('Deleted content', target.title, `Removed ${target.kind}.`);
                showToast('Content removed.');
              }}
              onViewContent={(contentId) => {
                setData((prev) => ({
                  ...prev,
                  content: prev.content.map((c) =>
                    c.id === contentId ? { ...c, views: c.views + 1 } : c
                  ),
                }));
              }}
              onSubmitQuiz={(contentId, score, maxScore) => {
                const target = data.content.find((c) => c.id === contentId);
                setData((prev) => ({
                  ...prev,
                  content: prev.content.map((c) =>
                    c.id === contentId ? { ...c, completions: c.completions + 1 } : c
                  ),
                  users: prev.users.map((u) =>
                    u.id === activeUser.id ? { ...u, points: u.points + score * 40 } : u
                  ),
                  submissions: [
                    {
                      id: `sub-${Date.now()}`,
                      contentId,
                      contentTitle: target?.title || 'Quiz',
                      learnerId: activeUser.id,
                      learnerName: activeUser.displayName,
                      score,
                      maxScore,
                      submittedAt: new Date().toISOString(),
                      status: 'graded',
                    },
                    ...prev.submissions,
                  ],
                }));
                recordOfflineQueue('submit_quiz', `Submitted quiz (${score}/${maxScore})`, { contentId, score });
                showToast(`Quiz saved: ${score}/${maxScore}.`);
              }}
              onGradeSubmission={(submissionId, feedback) => {
                const target = data.submissions.find((s) => s.id === submissionId);
                if (effectiveRole === 'teacher' && (!target || !isLearnerLinkedToActor('teacher', activeUser, target.learnerId))) {
                  return;
                }
                setData((prev) => ({
                  ...prev,
                  submissions: prev.submissions.map((s) =>
                    s.id === submissionId ? { ...s, status: 'graded', score: s.maxScore, feedback } : s
                  ),
                }));
                showToast('Submission marked graded.');
              }}
            />
          )}

          {section === 'pages' && (
            <CustomPageView
              pages={data.siteConfig.customPages || []}
              forms={data.siteConfig.customForms || []}
              selectedPageId={selectedCustomPageId}
              onSelectPage={(id) => setSelectedCustomPageId(id)}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              availableSections={navSections}
              whatsappConfig={whatsappAddonEnabled ? data.siteConfig.whatsapp : undefined}
              onRecordSubmission={recordFormSubmission}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'custom_module' && (
            <CustomModuleView
              modules={data.siteConfig.customModules || []}
              selectedModuleId={selectedCustomModuleId}
              onSelectModule={(modId) => setSelectedCustomModuleId(modId)}
              entriesByModule={data.customModuleEntries || {}}
              checklistStateByModule={data.customModuleChecklistState || {}}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              availableSections={navSections}
              onAddEntry={(moduleId, entry: CustomModuleEntry) => {
                const mod = (data.siteConfig.customModules || []).find((m) => m.id === moduleId);
                setData((prev) => {
                  const currentList =
                    prev.customModuleEntries?.[moduleId] ?? mod?.seedEntries ?? [];
                  return {
                    ...prev,
                    customModuleEntries: {
                      ...(prev.customModuleEntries || {}),
                      [moduleId]: [entry, ...currentList],
                    },
                  };
                });
                appendAudit(
                  'Logged module entry',
                  mod?.name || moduleId,
                  `Added entry (${entry.status}) by ${activeUser.displayName}.`
                );
                showToast(`Added entry to ${mod?.name || 'module'}.`);
              }}
              onCycleEntryStatus={(moduleId, entryId) => {
                const mod = (data.siteConfig.customModules || []).find((m) => m.id === moduleId);
                const nextMap: Record<CustomModuleEntry['status'], CustomModuleEntry['status']> = {
                  Active: 'Pending',
                  Pending: 'Completed',
                  Completed: 'Active',
                };
                setData((prev) => {
                  const currentList =
                    prev.customModuleEntries?.[moduleId] ?? mod?.seedEntries ?? [];
                  return {
                    ...prev,
                    customModuleEntries: {
                      ...(prev.customModuleEntries || {}),
                      [moduleId]: currentList.map((en) =>
                        en.id === entryId ? { ...en, status: nextMap[en.status] } : en
                      ),
                    },
                  };
                });
              }}
              onDeleteEntry={(moduleId, entryId) => {
                const mod = (data.siteConfig.customModules || []).find((m) => m.id === moduleId);
                setData((prev) => {
                  const currentList =
                    prev.customModuleEntries?.[moduleId] ?? mod?.seedEntries ?? [];
                  return {
                    ...prev,
                    customModuleEntries: {
                      ...(prev.customModuleEntries || {}),
                      [moduleId]: currentList.filter((en) => en.id !== entryId),
                    },
                  };
                });
                showToast('Entry removed.');
              }}
              onToggleChecklist={(moduleId, itemId, nextCompleted) => {
                setData((prev) => ({
                  ...prev,
                  customModuleChecklistState: {
                    ...(prev.customModuleChecklistState || {}),
                    [moduleId]: {
                      ...((prev.customModuleChecklistState || {})[moduleId] || {}),
                      [itemId]: nextCompleted,
                    },
                  },
                }));
              }}
              onAddChecklistItem={(moduleId, label) => {
                if (!canAllocateCoursesOrModules(effectiveRole)) return;
                const itemId = `chk-${Date.now().toString(36)}`;
                const nextModules = (data.siteConfig.customModules || []).map((m) =>
                  m.id === moduleId
                    ? {
                        ...m,
                        checklistItems: [
                          ...m.checklistItems,
                          { id: itemId, label, completed: false },
                        ],
                      }
                    : m
                );
                saveSiteConfig(
                  { ...data.siteConfig, customModules: nextModules, updatedAt: new Date().toISOString() },
                  `Added checklist step "${label}"`
                );
              }}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'forms' && (
            <FormsDirectoryView
              forms={data.siteConfig.customForms || []}
              submissions={data.formSubmissions}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              whatsappConfig={whatsappAddonEnabled ? data.siteConfig.whatsapp : undefined}
              onRecordSubmission={recordFormSubmission}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'whatsapp_alerts' && (
            <WhatsAppAlertsView activeUser={activeUser} activeSchool={activeSchool} />
          )}

          {section === 'ai_lessons' && (
            <AiLessonPlannerView activeUser={activeUser} activeSchool={activeSchool} />
          )}

          {section === 'finance_accounting' && (
            <FinanceAccountingView activeUser={activeUser} activeSchool={activeSchool} />
          )}

          {section === 'student_portfolio' && (
            <StudentPortfolioView activeUser={activeUser} activeSchool={activeSchool} />
          )}

          {section === 'report_cards' && (
            <ReportCardsView
              activeUser={activeUser}
              activeSchool={activeSchool}
              users={data.users}
              effectiveRole={effectiveRole}
              curriculumFrameworks={data.siteConfig.curriculumFrameworks || DEFAULT_CURRICULUM_FRAMEWORKS}
              activeFrameworkKey={data.siteConfig.activeFrameworkKey || 'cbse'}
              onSelectFramework={(key) => {
                setData((prev) => ({
                  ...prev,
                  siteConfig: { ...prev.siteConfig, activeFrameworkKey: key },
                }));
              }}
            />
          )}

          {section === 'staff_payroll' && (
            <StaffPayrollView activeUser={activeUser} activeSchool={activeSchool} />
          )}

          {section === 'parent_booking' && (
            <ParentBookingView activeUser={activeUser} activeSchool={activeSchool} />
          )}

          {section === 'transport_tracker' && (
            <LoctransieTransportView
              activeUser={activeUser}
              activeSchool={activeSchool}
              effectiveRole={effectiveRole}
              allUsers={data.users}
              students={data.transportStudents && data.transportStudents.length > 0 ? data.transportStudents : DEFAULT_TRANSPORT_STUDENTS}
              absenceRequests={data.absenceRequests || []}
              invoices={data.invoices}
              fares={data.transportFares || []}
              signups={data.transportSignups || []}
              trafficAlerts={data.transportTrafficAlerts || []}
              notifications={data.notifications}
              onChangeStudents={(nextStudents) => {
                setData((prev) => ({ ...prev, transportStudents: nextStudents }));
              }}
              onChangeFares={(nextFares) => {
                setData((prev) => ({ ...prev, transportFares: nextFares }));
                appendAudit('Updated bus fares', 'Loctransie Transport', `${nextFares.length} active fare plans`);
              }}
              onChangeSignups={(nextSignups) => {
                setData((prev) => ({ ...prev, transportSignups: nextSignups }));
              }}
              onChangeTrafficAlerts={(nextAlerts) => {
                setData((prev) => ({ ...prev, transportTrafficAlerts: nextAlerts }));
              }}
              onCreateInvoice={(newInv) => {
                setData((prev) => ({ ...prev, invoices: [newInv, ...prev.invoices] }));
                appendAudit('Created transport invoice', newInv.learnerName, `${newInv.courseName} (${newInv.amountZar} ZAR)`);
              }}
              onMarkInvoicePaid={(invoiceId) => {
                setData((prev) => ({
                  ...prev,
                  invoices: prev.invoices.map((inv) =>
                    inv.id === invoiceId
                      ? { ...inv, status: 'paid' as const, paidAt: new Date().toISOString().slice(0, 10) }
                      : inv
                  ),
                }));
                appendAudit('Marked invoice paid', invoiceId, 'Transport payment confirmed');
              }}
              onSubmitAbsence={(req) => {
                const newReq = {
                  ...req,
                  id: `abs-${Date.now().toString(36)}`,
                  status: 'submitted' as const,
                  createdAt: new Date().toISOString(),
                };
                setData((prev) => {
                  const baseStudents =
                    prev.transportStudents && prev.transportStudents.length > 0
                      ? prev.transportStudents
                      : DEFAULT_TRANSPORT_STUDENTS;
                  const nextStudents = baseStudents.map((st) =>
                    st.id === req.studentId ||
                    (req.learnerId && st.learnerId === req.learnerId) ||
                    st.name.toLowerCase() === req.learnerName.toLowerCase()
                      ? { ...st, status: 'absent' as const, lastUpdatedAt: new Date().toISOString() }
                      : st
                  );
                  return {
                    ...prev,
                    transportStudents: nextStudents,
                    absenceRequests: [newReq, ...(prev.absenceRequests || [])],
                  };
                });
                appendNotification(
                  `Absence notice: ${req.learnerName}`,
                  `${req.parentName} reported absence for ${req.date} (${req.reason}). Bus manifest pin updated to Absent.`,
                  'teacher',
                  'warning'
                );
                appendNotification(
                  `Bus manifest update: ${req.learnerName} absent`,
                  `Skip pickup on ${req.date} — ${req.reason}.`,
                  'driver',
                  'warning'
                );
                appendNotification(
                  `Bus manifest update: ${req.learnerName} absent`,
                  `Skip pickup on ${req.date} — ${req.reason}.`,
                  'admin',
                  'warning'
                );
                appendAudit('Submitted absence request', req.learnerName, `${req.date}: ${req.reason}`);
                showToast(`Absence submitted for ${req.learnerName}. Driver & teacher notified.`);
              }}
              onAcknowledgeAbsence={(absenceId) => {
                setData((prev) => ({
                  ...prev,
                  absenceRequests: (prev.absenceRequests || []).map((a) =>
                    a.id === absenceId ? { ...a, status: 'acknowledged' } : a
                  ),
                }));
                showToast('Absence request acknowledged.');
              }}
              onDispatchAlert={(title, body, severity = 'info') => {
                appendNotification(title, body, 'parent', severity);
                showToast(title);
              }}
              onDispatchRoleAlert={(title, body, targetRole, severity = 'info') => {
                appendNotification(title, body, targetRole, severity);
                showToast(title);
              }}
              onFlagChatPii={(recipientName, reasons, snippet) => {
                setData((prev) => ({
                  ...prev,
                  chatFlags: [
                    {
                      id: `flg-${Date.now().toString(36)}`,
                      senderId: activeUser.id,
                      senderName: activeUser.displayName,
                      senderRole: effectiveRole,
                      recipientId: 'loctransie-dispatch',
                      recipientName,
                      reasons,
                      snippet,
                      status: 'open' as const,
                      createdAt: new Date().toISOString(),
                    },
                    ...(prev.chatFlags || []),
                  ].slice(0, 100),
                }));
                appendAudit('Blocked PII in transport chat', recipientName, reasons.join(' '));
              }}
            />
          )}

          {section === 'canteen_wallet' && (
            <CanteenWalletView activeUser={activeUser} activeSchool={activeSchool} />
          )}

          {section === 'smart_timetable' && (
            <SmartTimetableView
              activeUser={activeUser}
              activeSchool={activeSchool}
              effectiveRole={effectiveRole}
              timetables={data.smartTimetables || DEFAULT_SMART_TIMETABLES}
              slotTypeOverride={data.siteConfig.pageDropdownOverrides?.smart_timetable?.slot_types}
              onChangeTimetables={(nextTimetables) => {
                setData((prev) => ({ ...prev, smartTimetables: nextTimetables }));
              }}
            />
          )}

          {section === 'digital_library' && (
            <DigitalLibraryView
              activeUser={activeUser}
              activeSchool={activeSchool}
              effectiveRole={effectiveRole}
              books={data.digitalBooks || DEFAULT_DIGITAL_BOOKS}
              accessRecords={data.bookAccessRecords || []}
              categoryOverride={data.siteConfig.pageDropdownOverrides?.digital_library?.categories}
              onChangeBooks={(nextBooks) => {
                setData((prev) => ({ ...prev, digitalBooks: nextBooks }));
              }}
              onChangeAccessRecords={(nextRecords) => {
                setData((prev) => ({ ...prev, bookAccessRecords: nextRecords }));
              }}
            />
          )}

          {section === 'alumni_mentorship' && (
            <AlumniMentorshipView activeUser={activeUser} activeSchool={activeSchool} />
          )}

          {section === 'tutor_marketplace' && (
            <TutorMarketplaceView activeUser={activeUser} activeSchool={activeSchool} />
          )}

          {section === 'courses' && (
            <OnlineCoursesView
              courses={data.onlineCourses}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              scopedBranchId={scopedBranchId}
              siteConfig={data.siteConfig}
              onEnrollCourse={(courseId, paidAmountZar) => {
                const target = data.onlineCourses.find((c) => c.id === courseId);
                setData((prev) => ({
                  ...prev,
                  onlineCourses: prev.onlineCourses.map((c) => {
                    if (c.id !== courseId) return c;
                    if (c.enrollments.some((e) => e.userId === activeUser.id)) return c;
                    return {
                      ...c,
                      enrollments: [
                        ...c.enrollments,
                        {
                          userId: activeUser.id,
                          userName: activeUser.displayName,
                          branchId: resolveUserBranchId(activeUser),
                          enrolledAt: new Date().toISOString(),
                          paidAmountZar,
                          completedLessonIds: [],
                        },
                      ],
                    };
                  }),
                }));
                appendAudit(
                  'Course enrollment',
                  target?.title || courseId,
                  paidAmountZar > 0 ? `Paid R${paidAmountZar} checkout.` : 'Free enrollment.'
                );
                showToast(paidAmountZar > 0 ? `Enrolled & paid R${paidAmountZar}.` : 'Enrolled in course.');
              }}
              onToggleLessonComplete={(courseId, lessonId) => {
                setData((prev) => ({
                  ...prev,
                  onlineCourses: prev.onlineCourses.map((c) => {
                    if (c.id !== courseId) return c;
                    const exists = c.enrollments.some((e) => e.userId === activeUser.id);
                    const nextEnrollments = exists
                      ? c.enrollments.map((e) => {
                          if (e.userId !== activeUser.id) return e;
                          const done = e.completedLessonIds.includes(lessonId);
                          return {
                            ...e,
                            completedLessonIds: done
                              ? e.completedLessonIds.filter((id) => id !== lessonId)
                              : [...e.completedLessonIds, lessonId],
                          };
                        })
                      : [
                          ...c.enrollments,
                          {
                            userId: activeUser.id,
                            userName: activeUser.displayName,
                            branchId: resolveUserBranchId(activeUser),
                            enrolledAt: new Date().toISOString(),
                            paidAmountZar: 0,
                            completedLessonIds: [lessonId],
                          },
                        ];
                    return { ...c, enrollments: nextEnrollments };
                  }),
                }));
                showToast('Course progress updated.');
              }}
              onCreateCourse={(course) => {
                if (!canAllocateCoursesOrModules(effectiveRole)) return;
                const id = `crs-${Date.now().toString(36)}`;
                setData((prev) => ({
                  ...prev,
                  onlineCourses: [
                    {
                      ...course,
                      id,
                      enrollments: [],
                      updatedAt: new Date().toISOString(),
                    },
                    ...prev.onlineCourses,
                  ],
                }));
                appendAudit('Published online course', course.title, `Pricing: ${course.pricingType}.`);
                showToast(`Created course "${course.title}".`);
              }}
              onToggleCoursePublished={(courseId) => {
                if (!canAllocateCoursesOrModules(effectiveRole)) return;
                setData((prev) => ({
                  ...prev,
                  onlineCourses: prev.onlineCourses.map((c) =>
                    c.id === courseId ? { ...c, published: !c.published } : c
                  ),
                }));
                showToast('Course publish status updated.');
              }}
            />
          )}

          {section === 'attendance' && (
            <QrAttendanceView
              logs={data.attendanceLogs}
              users={data.users}
              branches={data.branches}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              scopedBranchId={scopedBranchId}
              onScanAttendance={({ userId, cardCode, scanMethod }) => {
                const target = data.users.find((u) => u.id === userId);
                if (!target) return;
                if (
                  effectiveRole === 'teacher' &&
                  target.id !== activeUser.id &&
                  (target.role !== 'learner' || !isLearnerLinkedToActor('teacher', activeUser, target.id))
                ) {
                  return;
                }
                const now = new Date();
                const dateStr = now.toISOString().slice(0, 10);
                const hh = String(now.getHours()).padStart(2, '0');
                const mm = String(now.getMinutes()).padStart(2, '0');
                const timeStr = `${hh}:${mm}`;
                const isLate = now.getHours() > 8 || (now.getHours() === 8 && now.getMinutes() > 0);
                const branchId = resolveUserBranchId(target);
                setData((prev) => ({
                  ...prev,
                  attendanceLogs: [
                    {
                      id: `att-${Date.now().toString(36)}`,
                      userId: target.id,
                      userName: target.displayName,
                      role: target.role,
                      branchId,
                      cardCode,
                      date: dateStr,
                      clockInAt: timeStr,
                      status: isLate ? 'late' : 'on_time',
                      scanMethod,
                    },
                    ...prev.attendanceLogs,
                  ],
                }));
                appendAudit('QR attendance check-in', target.displayName, `${cardCode} via ${scanMethod} at ${timeStr}.`);
                showToast(`${target.displayName} checked in at ${timeStr}.`);
              }}
              onClockOut={(recordId) => {
                const targetLog = data.attendanceLogs.find((l) => l.id === recordId);
                if (
                  effectiveRole === 'teacher' &&
                  targetLog &&
                  targetLog.userId !== activeUser.id &&
                  !isLearnerLinkedToActor('teacher', activeUser, targetLog.userId)
                ) {
                  return;
                }
                const now = new Date();
                const outTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                setData((prev) => ({
                  ...prev,
                  attendanceLogs: prev.attendanceLogs.map((l) => {
                    if (l.id !== recordId) return l;
                    const [inH, inM] = l.clockInAt.split(':').map((n) => Number(n) || 0);
                    const startMins = inH * 60 + inM;
                    const endMins = now.getHours() * 60 + now.getMinutes();
                    const diffHours = Math.max(0.25, Number(((endMins - startMins) / 60).toFixed(2)));
                    return {
                      ...l,
                      clockOutAt: outTime,
                      hoursWorked: diffHours,
                    };
                  }),
                }));
                showToast(`Clock-out recorded at ${outTime}.`);
              }}
            />
          )}

          {section === 'live_classes' && (
            <LiveClassesView
              sessions={data.liveClasses}
              addons={data.siteConfig.addons}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              scopedBranchId={scopedBranchId}
              onCreateSession={(payload) => {
                const id = `lc-${Date.now().toString(36)}`;
                setData((prev) => ({
                  ...prev,
                  liveClasses: [
                    {
                      ...payload,
                      id,
                      status: 'scheduled',
                      joinLogs: [],
                    },
                    ...prev.liveClasses,
                  ],
                }));
                appendAudit('Scheduled live class', payload.title, `Provider: ${payload.provider} (${payload.targetGrade}).`);
                showToast(`Scheduled ${payload.provider === 'zoom' ? 'Zoom' : 'Google Meet'} session.`);
              }}
              onJoinSession={(sessionId) => {
                setData((prev) => ({
                  ...prev,
                  liveClasses: prev.liveClasses.map((s) => {
                    if (s.id !== sessionId) return s;
                    const already = s.joinLogs.some((j) => j.userId === activeUser.id);
                    return {
                      ...s,
                      joinLogs: already
                        ? s.joinLogs
                        : [
                            ...s.joinLogs,
                            {
                              id: `lj-${Date.now().toString(36)}`,
                              userId: activeUser.id,
                              userName: activeUser.displayName,
                              role: effectiveRole,
                              branchId: resolveUserBranchId(activeUser),
                              joinedAt: new Date().toISOString(),
                            },
                          ],
                    };
                  }),
                }));
                showToast('Attendance logged for live class.');
              }}
              onUpdateSessionStatus={(sessionId, nextStatus) => {
                setData((prev) => ({
                  ...prev,
                  liveClasses: prev.liveClasses.map((s) => (s.id === sessionId ? { ...s, status: nextStatus } : s)),
                }));
                showToast(`Session marked ${nextStatus}.`);
              }}
            />
          )}

          {section === 'cbse_exams' && (
            <CbseExamsView
              exams={data.cbseExams}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              scopedBranchId={scopedBranchId}
              curriculumFrameworks={data.siteConfig.curriculumFrameworks || DEFAULT_CURRICULUM_FRAMEWORKS}
              activeFrameworkKey={data.siteConfig.activeFrameworkKey || 'cbse'}
              onSaveFrameworks={(nextFrameworks, nextKey) => {
                setData((prev) => ({
                  ...prev,
                  siteConfig: {
                    ...prev.siteConfig,
                    curriculumFrameworks: nextFrameworks,
                    activeFrameworkKey: nextKey,
                    updatedAt: new Date().toISOString(),
                  },
                }));
                appendAudit('Updated education framework', nextKey, 'Saved grading scale & assessment weights.');
                showToast('Saved education framework settings.');
              }}
              onUpdateExam={(updated) => {
                if (effectiveRole === 'teacher' && !isLearnerLinkedToActor('teacher', activeUser, updated.learnerId)) {
                  return;
                }
                setData((prev) => {
                  const exists = prev.cbseExams.some((ex) => ex.id === updated.id);
                  return {
                    ...prev,
                    cbseExams: exists
                      ? prev.cbseExams.map((ex) => (ex.id === updated.id ? updated : ex))
                      : [updated, ...prev.cbseExams],
                  };
                });
                appendAudit('Saved report card evaluation', updated.learnerName, `${updated.term} (${updated.termWeightPct}% weightage).`);
                showToast(`Report card saved for ${updated.learnerName}.`);
              }}
              onDeleteExam={(examId) => {
                setData((prev) => ({
                  ...prev,
                  cbseExams: prev.cbseExams.filter((ex) => ex.id !== examId),
                }));
                showToast('Report card deleted.');
              }}
            />
          )}

          {section === 'behaviour' && (
            <BehaviourRecordsView
              records={data.behaviourRecords}
              categories={data.behaviourCategories}
              users={data.users}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              scopedBranchId={scopedBranchId}
              onAddRecord={(payload) => {
                if (effectiveRole === 'teacher' && !isLearnerLinkedToActor('teacher', activeUser, payload.learnerId)) {
                  return;
                }
                const id = `bh-${Date.now().toString(36)}`;
                setData((prev) => ({
                  ...prev,
                  behaviourRecords: [
                    {
                      ...payload,
                      id,
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.behaviourRecords,
                  ],
                }));
                appendAudit('Logged conduct record', payload.learnerName, `${payload.categoryLabel} (${payload.points > 0 ? `+${payload.points}` : payload.points}).`);
                showToast(`Recorded ${payload.categoryLabel} for ${payload.learnerName}.`);
              }}
              onAddCategory={(payload) => {
                const id = `bc-${Date.now().toString(36)}`;
                setData((prev) => ({
                  ...prev,
                  behaviourCategories: [...prev.behaviourCategories, { ...payload, id }],
                }));
                showToast(`Added conduct category "${payload.label}".`);
              }}
            />
          )}

          {section === 'users' && (
            <UsersAdminView
              users={data.users}
              branches={data.branches}
              customRoles={data.siteConfig.customRoles || []}
              scopedBranchId={scopedBranchId}
              apps={data.apps}
              availableCourses={availableCourses}
              availableRegions={availableRegions}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              onCreateUser={(payload) => {
                if (!canAllocateLearners(effectiveRole)) return;
                const id = `u-${Date.now().toString(36)}`;
                const customMatch = payload.customRoleId
                  ? data.siteConfig.customRoles?.find((cr) => cr.id === payload.customRoleId)
                  : undefined;
                const newUser: UserRecord = {
                  id,
                  username: payload.username,
                  displayName: payload.displayName,
                  email: payload.email,
                  role: payload.role,
                  ...(payload.customRoleId ? { customRoleId: payload.customRoleId } : {}),
                  status: 'active',
                  region: payload.region,
                  branchId: payload.branchId || REGION_TO_BRANCH_ID[payload.region] || 'br-gn',
                  ...(activeUser.schoolId ? { schoolId: activeUser.schoolId } : {}),
                  avatarEmoji: '🌟',
                  points: 0,
                  streakDays: 0,
                  courseIds: payload.courseIds || [],
                  appIds: payload.appIds || ['makecode', 'scratch', 'tinkercad'],
                  linkedLearnerIds: [],
                  ...(payload.accessPolicy ? { accessPolicy: payload.accessPolicy } : {}),
                  lastActiveAt: new Date().toISOString(),
                  createdAt: new Date().toISOString(),
                };
                setData((prev) => ({ ...prev, users: [newUser, ...prev.users] }));
                appendAudit(
                  'Created user',
                  newUser.displayName,
                  `Assigned role ${customMatch ? customMatch.name : ROLE_LABELS[newUser.role]} (${newUser.region}).`
                );
                showToast(`Account created for ${newUser.displayName}.`);
              }}
              onUpdateRole={(userId, role, customRoleId) => {
                if (!canAllocateLearners(effectiveRole)) return;
                const target = data.users.find((u) => u.id === userId);
                const customMatch = customRoleId
                  ? data.siteConfig.customRoles?.find((cr) => cr.id === customRoleId)
                  : undefined;
                setData((prev) => ({
                  ...prev,
                  users: prev.users.map((u) =>
                    u.id === userId
                      ? {
                          ...u,
                          role,
                          customRoleId: customMatch ? customMatch.id : undefined,
                          ...(customMatch
                            ? {
                                accessPolicy: {
                                  allowedSections: customMatch.allowedSections,
                                  canViewVideos: customMatch.canViewVideos,
                                  canUseAssistant: customMatch.canUseAssistant,
                                  canSaveOffline: customMatch.canSaveOffline,
                                  canEditProfile: customMatch.canEditProfile,
                                  notes: `Custom role: ${customMatch.name}`,
                                },
                              }
                            : u.customRoleId
                            ? { accessPolicy: undefined }
                            : {}),
                        }
                      : u
                  ),
                }));
                if (target) {
                  appendAudit(
                    'Changed role',
                    target.displayName,
                    `Updated role to ${customMatch ? `${customMatch.name} (${ROLE_LABELS[role]})` : ROLE_LABELS[role]}.`
                  );
                }
                showToast('User role updated.');
              }}
              onToggleStatus={(userId) => {
                if (!canAllocateLearners(effectiveRole)) return;
                const target = data.users.find((u) => u.id === userId);
                const nextStatus = target?.status === 'active' ? 'disabled' : 'active';
                setData((prev) => ({
                  ...prev,
                  users: prev.users.map((u) =>
                    u.id === userId ? { ...u, status: nextStatus } : u
                  ),
                }));
                if (target) appendAudit(`${nextStatus === 'disabled' ? 'Disabled' : 'Enabled'} account`, target.displayName, `Account status set to ${nextStatus}.`);
                showToast(`Account ${nextStatus}.`);
              }}
              onUpdateAccessPolicy={(userId, payload) => {
                if (!canAllocateLearners(effectiveRole)) return;
                const target = data.users.find((u) => u.id === userId);
                setData((prev) => ({
                  ...prev,
                  users: prev.users.map((u) =>
                    u.id === userId
                      ? {
                          ...u,
                          courseIds: payload.courseIds,
                          appIds: payload.appIds,
                          ...(payload.linkedLearnerIds ? { linkedLearnerIds: payload.linkedLearnerIds } : {}),
                          accessPolicy: payload.accessPolicy,
                        }
                      : u
                  ),
                }));
                if (target) {
                  appendAudit(
                    'Updated access limits',
                    target.displayName,
                    payload.accessPolicy
                      ? `Allowed ${payload.accessPolicy.allowedSections?.length || 0} sections, ${payload.courseIds.length} courses, videos=${payload.accessPolicy.canViewVideos}.`
                      : 'Reset to standard role permissions.'
                  );
                }
                showToast(`Access limits saved for ${target?.displayName || 'user'}.`);
              }}
            />
          )}

          {section === 'groups' && (
            <GroupsView
              groups={data.groups}
              users={data.users}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              scopedBranchId={scopedBranchId}
              onSaveNotes={(groupId, notes) => {
                const targetGroup = data.groups.find((g) => g.id === groupId);
                if (
                  effectiveRole === 'teacher' &&
                  (!targetGroup || !targetGroup.memberIds.some((id) => isLearnerLinkedToActor('teacher', activeUser, id)))
                ) {
                  return;
                }
                setData((prev) => ({
                  ...prev,
                  groups: prev.groups.map((g) => (g.id === groupId ? { ...g, notes } : g)),
                }));
                recordOfflineQueue('group_note', 'Updated project notes', { groupId });
                showToast('Project notes saved.');
              }}
              onSendMessage={(groupId, text) => {
                const targetGroup = data.groups.find((g) => g.id === groupId);
                if (
                  effectiveRole === 'teacher' &&
                  (!targetGroup || !targetGroup.memberIds.some((id) => isLearnerLinkedToActor('teacher', activeUser, id)))
                ) {
                  return;
                }
                setData((prev) => ({
                  ...prev,
                  groups: prev.groups.map((g) =>
                    g.id === groupId
                      ? {
                          ...g,
                          messages: [
                            ...g.messages,
                            {
                              id: `gm-${Date.now()}`,
                              senderName: activeUser.displayName,
                              text,
                              sentAt: new Date().toISOString(),
                            },
                          ],
                        }
                      : g
                  ),
                }));
              }}
            />
          )}

          {section === 'meetings' && (
            <MeetingsView
              meetings={data.meetings}
              users={data.users}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              scopedBranchId={scopedBranchId}
              onRequestMeeting={(payload) => {
                if (
                  effectiveRole === 'teacher' &&
                  !data.users.some(
                    (u) =>
                      u.role === 'learner' &&
                      u.displayName === payload.learnerName &&
                      isLearnerLinkedToActor('teacher', activeUser, u.id)
                  )
                ) {
                  return;
                }
                setData((prev) => ({
                  ...prev,
                  meetings: [
                    {
                      id: `mtg-${Date.now()}`,
                      requesterId: activeUser.id,
                      requesterName: activeUser.displayName,
                      learnerName: payload.learnerName,
                      topic: payload.topic,
                      preferredDate: payload.preferredDate,
                      region: payload.region,
                      branchId: scopedBranchId === 'all' ? resolveUserBranchId(activeUser) : scopedBranchId,
                      status: 'requested',
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.meetings,
                  ],
                }));
                showToast('Meeting request submitted.');
              }}
              onRespondMeeting={(id, status) => {
                const target = data.meetings.find((m) => m.id === id);
                setData((prev) => ({
                  ...prev,
                  meetings: prev.meetings.map((m) => (m.id === id ? { ...m, status } : m)),
                  notifications: [
                    {
                      id: `ntf-${Date.now()}`,
                      title: `Meeting ${status}`,
                      body: `${target?.topic || 'Your meeting request'} was ${status} by ${activeUser.displayName}.`,
                      targetRole: 'all',
                      targetRegion: target?.region || 'All Regions',
                      severity: status === 'approved' ? 'success' : 'warning',
                      senderId: activeUser.id,
                      senderName: activeUser.displayName,
                      readBy: [],
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.notifications,
                  ],
                }));
                sendNativePushNotification(`Meeting ${status}`, target?.topic || 'Updated in SteamHub.');
                showToast(`Meeting ${status}.`);
              }}
            />
          )}

          {section === 'messages' && (
            <MessagesView
              messages={data.messages}
              users={data.users}
              groups={data.groups}
              onlineCourses={data.onlineCourses}
              liveClasses={data.liveClasses}
              customRoles={data.siteConfig.customRoles}
              activeCustomRoleId={customRolePreview}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              chatFlags={data.chatFlags || []}
              moderationPolicy={data.siteConfig.chatModeration}
              onFlagPiiAttempt={(recipientId, recipientName, reasons, snippet) => {
                setData((prev) => ({
                  ...prev,
                  chatFlags: [
                    {
                      id: `flg-${Date.now().toString(36)}`,
                      senderId: activeUser.id,
                      senderName: activeUser.displayName,
                      senderRole: effectiveRole,
                      recipientId,
                      recipientName,
                      reasons,
                      snippet,
                      status: 'open' as const,
                      createdAt: new Date().toISOString(),
                    },
                    ...(prev.chatFlags || []),
                  ].slice(0, 100),
                }));
                appendAudit('Blocked PII in messages', recipientName, reasons.join(' '));
              }}
              onUpdateFlagStatus={(flagId, status) => {
                setData((prev) => ({
                  ...prev,
                  chatFlags: (prev.chatFlags || []).map((f) =>
                    f.id === flagId ? { ...f, status } : f
                  ),
                }));
                showToast(`Flag marked ${status}.`);
              }}
              onUpdateModerationPolicy={(policy) => {
                saveSiteConfig(
                  {
                    ...data.siteConfig,
                    chatModeration: policy,
                    updatedAt: new Date().toISOString(),
                  },
                  'Updated chat moderation policy'
                );
                showToast('Chat moderation policy saved.');
              }}
              onSendMessage={(recipientId, subject, body) => {
                const recipient = data.users.find((u) => u.id === recipientId);
                if (effectiveRole === 'teacher' && recipient) {
                  if (recipient.role === 'learner' && !isLearnerLinkedToActor('teacher', activeUser, recipient.id)) {
                    return;
                  }
                  if (
                    recipient.role === 'parent' &&
                    !getLinkedLearnerIds(recipient).some((id) => isLearnerLinkedToActor('teacher', activeUser, id))
                  ) {
                    return;
                  }
                }
                setData((prev) => ({
                  ...prev,
                  messages: [
                    {
                      id: `msg-${Date.now()}`,
                      senderId: activeUser.id,
                      senderName: activeUser.displayName,
                      senderRole: effectiveRole,
                      recipientId,
                      recipientName: recipient?.displayName || 'User',
                      subject,
                      body,
                      read: false,
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.messages,
                  ],
                }));
                recordOfflineQueue('send_message', `Message: ${subject}`, { recipientId });
                showToast('Message sent.');
              }}
            />
          )}

          {section === 'billing' && (
            <BillingView
              invoices={data.invoices}
              effectiveRole={effectiveRole}
              scopedBranchId={scopedBranchId}
              availableCourses={availableCourses}
              onCreateInvoice={(payload) => {
                const id = `inv-${Math.floor(110 + Math.random() * 880)}`;
                setData((prev) => ({
                  ...prev,
                  invoices: [
                    {
                      id,
                      accountCode: `S4K-${Math.floor(100 + Math.random() * 899)}`,
                      learnerId: '',
                      learnerName: payload.learnerName,
                      courseName: payload.courseName,
                      amountZar: payload.amountZar,
                      status: 'pending',
                      dueDate: payload.dueDate,
                      branchId: scopedBranchId === 'all' ? resolveUserBranchId(activeUser) : scopedBranchId,
                    },
                    ...prev.invoices,
                  ],
                }));
                showToast(`Invoice ${id.toUpperCase()} created.`);
              }}
              onMarkPaid={(invoiceId) => {
                setData((prev) => ({
                  ...prev,
                  invoices: prev.invoices.map((i) =>
                    i.id === invoiceId
                      ? { ...i, status: 'paid', paidAt: new Date().toISOString().slice(0, 10) }
                      : i
                  ),
                }));
                showToast('Invoice marked as paid.');
              }}
            />
          )}

          {section === 'leaderboard' && (
            <LeaderboardView
              users={data.users}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
            />
          )}

          {section === 'notifications' && (
            <NotificationsView
              notifications={data.notifications}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              availableRegions={availableRegions}
              pushPermission={pushPermission}
              onEnablePush={requestPermission}
              onTestPush={() =>
                sendNativePushNotification(
                  'SteamHub test alert',
                  'Push notifications are working on this device.'
                )
              }
              onMarkRead={(id) => {
                setData((prev) => ({
                  ...prev,
                  notifications: prev.notifications.map((n) =>
                    n.id === id && !n.readBy.includes(activeUser.id)
                      ? { ...n, readBy: [...n.readBy, activeUser.id] }
                      : n
                  ),
                }));
              }}
              onMarkAllRead={() => {
                setData((prev) => ({
                  ...prev,
                  notifications: prev.notifications.map((n) =>
                    n.readBy.includes(activeUser.id)
                      ? n
                      : { ...n, readBy: [...n.readBy, activeUser.id] }
                  ),
                }));
                showToast('All alerts marked read.');
              }}
              onSendBroadcast={(payload) => {
                setData((prev) => ({
                  ...prev,
                  notifications: [
                    {
                      id: `ntf-${Date.now()}`,
                      title: payload.title,
                      body: payload.body,
                      targetRole: payload.targetRole,
                      targetRegion: payload.targetRegion,
                      severity: payload.severity,
                      senderId: activeUser.id,
                      senderName: activeUser.displayName,
                      readBy: [],
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.notifications,
                  ],
                }));
                appendAudit('Published notification', payload.title, `Audience: ${payload.targetRole} · ${payload.targetRegion}.`);
                sendNativePushNotification(payload.title, payload.body);
              }}
            />
          )}

          {section === 'settings' && isAdminRole(effectiveRole) && (
            <AdminSettingsView
              siteConfig={data.siteConfig}
              formSubmissions={data.formSubmissions}
              hasServerAuth={hasServerAuth}
              effectiveRole={effectiveRole}
              onSaveConfig={(nextConfig, auditLabel) => {
                saveSiteConfig(nextConfig, auditLabel);
                showToast(auditLabel);
              }}
              onNavigate={handleNavigate}
              onOpenCustomPage={(pageId) => {
                setSelectedCustomPageId(pageId);
                handleNavigate('pages');
              }}
              onOpenCustomModule={(moduleId) => {
                setSelectedCustomModuleId(moduleId);
                handleNavigate('custom_module');
              }}
            />
          )}

          {section === 'audit' && isAdminRole(effectiveRole) && (
            <AuditLogView logs={data.auditLogs} regionCount={availableRegions.length} />
          )}

          {section === 'profile' && (
            <ProfileView
              activeUser={activeUser}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              pushPermission={pushPermission}
              onEnablePush={requestPermission}
              offlineQueueCount={data.offlineQueue.length}
              offlineSavedLessonsCount={data.content.filter((c) => c.offlineSaved).length}
              onSyncNow={handleSyncNow}
              hasServerAuth={hasServerAuth}
              twoFactorAddonEnabled={isAddonEnabled(data.siteConfig.addons, 'addon-two-factor-auth')}
              twoFactorPolicy={data.siteConfig.twoFactor}
              availableRegions={availableRegions}
              onUpdateProfile={(updates) => {
                setData((prev) => ({
                  ...prev,
                  users: prev.users.map((u) =>
                    u.id === activeUser.id ? { ...u, ...updates } : u
                  ),
                }));
                if (hasServerAuth) {
                  getAuthHeaders({ 'Content-Type': 'application/json' })
                    .then((headers) =>
                      fetch('/api/auth/profile', {
                        method: 'PATCH',
                        headers,
                        credentials: 'same-origin',
                        body: JSON.stringify(updates),
                      })
                    )
                    .catch(() => {});
                }
                recordOfflineQueue('update_profile', 'Updated user profile', updates);
                showToast('Profile updated.');
              }}
            />
          )}
        </main>
      </div>

      <ScreenGuardOverlay
        security={data.siteConfig.security}
        addonEnabled={guardAddonEnabled}
        isAuthenticated
        viewerLabel={viewerLabel}
      />

      <OfflineIndicator queuedCount={data.offlineQueue.length} onSyncNow={handleSyncNow} />

      {canUseAssistant && (
        <SteamHubAssistant
          effectiveRole={effectiveRole}
          displayName={activeUser.displayName}
        />
      )}

      <WhatsAppWidget
        config={data.siteConfig.whatsapp}
        addonEnabled={whatsappAddonEnabled}
        effectiveRole={effectiveRole}
        stackAboveAssistant={canUseAssistant}
      />

      {isAdminRole(effectiveRole) && (
        <PageCustomizeModal
          open={pageCustomizeOpen}
          section={section}
          defaultNavLabel={NAV_META[section].label}
          siteConfig={data.siteConfig}
          onClose={() => setPageCustomizeOpen(false)}
          onSaveSiteConfig={(nextConfig, auditLabel) => {
            saveSiteConfig(nextConfig, auditLabel);
            showToast('Page settings, dropdowns & custom items saved.');
          }}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-50 rounded-lg border border-slate-700 bg-[#0F172A] text-white px-4 py-2.5 text-xs font-medium shadow-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SteamHubApp />
    </ErrorBoundary>
  );
}
