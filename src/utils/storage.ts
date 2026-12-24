import type { AppStateData } from '../types/steamhub';
import { createSeedData } from '../data/seedData';
import {
  DEFAULT_CURRICULUM_FRAMEWORKS,
  DEFAULT_DIGITAL_BOOKS,
  DEFAULT_SMART_TIMETABLES,
} from './schoolFeatures';

const STORAGE_KEY = 'steamhub_workspace_v2';
const THEME_KEY = 'steamhub_theme';
const SESSION_USER_KEY = 'steamhub_active_user_id';
const IDB_NAME = 'SteamHubOfflineDB';
const IDB_STORE = 'avatars';

export function loadWorkspaceState(): AppStateData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedData();
    const parsed = JSON.parse(raw) as Partial<AppStateData>;
    const seed = createSeedData();
    const parsedContent = Array.isArray(parsed.content) ? parsed.content : seed.content;
    const hasSeededVideo = parsedContent.some((c) => c.kind === 'video');
    const mergedContent = hasSeededVideo
      ? parsedContent
      : [...seed.content.filter((c) => c.kind === 'video'), ...parsedContent];

    const mergedAddons = (() => {
      const saved = Array.isArray(parsed.siteConfig?.addons) ? parsed.siteConfig.addons : [];
      if (saved.length === 0) return seed.siteConfig.addons;
      const defaultMetaById = new Map(seed.siteConfig.addons.map((a) => [a.id, a]));
      const hydrated = saved.map((a) => {
        const def = defaultMetaById.get(a.id);
        return {
          ...a,
          ...(def?.superAdminOnly ? { superAdminOnly: true } : {}),
          ...(typeof a.priceMonthlyZar !== 'number' && typeof def?.priceMonthlyZar === 'number'
            ? { priceMonthlyZar: def.priceMonthlyZar }
            : {}),
          ...(typeof a.priceAnnualZar !== 'number' && typeof def?.priceAnnualZar === 'number'
            ? { priceAnnualZar: def.priceAnnualZar }
            : {}),
        };
      });
      const existingIds = new Set(hydrated.map((a) => a.id));
      const missingDefaults = seed.siteConfig.addons.filter((a) => !existingIds.has(a.id));
      return [...hydrated, ...missingDefaults];
    })();

    const loadedUsers = Array.isArray(parsed.users) && parsed.users.length ? parsed.users : seed.users;
    const mergedUsers = loadedUsers.some((u) => u.role === 'driver')
      ? loadedUsers
      : [...loadedUsers, ...seed.users.filter((u) => u.role === 'driver')];

    return {
      users: mergedUsers,
      schools: Array.isArray(parsed.schools) && parsed.schools.length ? parsed.schools : seed.schools,
      branches: Array.isArray(parsed.branches) && parsed.branches.length ? parsed.branches : seed.branches,
      apps: Array.isArray(parsed.apps) && parsed.apps.length ? parsed.apps : seed.apps,
      content: mergedContent,
      onlineCourses:
        Array.isArray(parsed.onlineCourses) && parsed.onlineCourses.length
          ? parsed.onlineCourses
          : seed.onlineCourses,
      attendanceLogs:
        Array.isArray(parsed.attendanceLogs) && parsed.attendanceLogs.length
          ? parsed.attendanceLogs
          : seed.attendanceLogs,
      liveClasses:
        Array.isArray(parsed.liveClasses) && parsed.liveClasses.length
          ? parsed.liveClasses
          : seed.liveClasses,
      cbseExams:
        Array.isArray(parsed.cbseExams) && parsed.cbseExams.length
          ? parsed.cbseExams
          : seed.cbseExams,
      behaviourRecords: Array.isArray(parsed.behaviourRecords)
        ? parsed.behaviourRecords
        : seed.behaviourRecords,
      behaviourCategories:
        Array.isArray(parsed.behaviourCategories) && parsed.behaviourCategories.length
          ? parsed.behaviourCategories
          : seed.behaviourCategories,
      transportRoutes:
        Array.isArray(parsed.transportRoutes) && parsed.transportRoutes.length
          ? parsed.transportRoutes
          : seed.transportRoutes,
      timetableSlots:
        Array.isArray(parsed.timetableSlots) && parsed.timetableSlots.length
          ? parsed.timetableSlots
          : seed.timetableSlots,
      smartTimetables:
        Array.isArray(parsed.smartTimetables) && parsed.smartTimetables.length > 0
          ? parsed.smartTimetables
          : DEFAULT_SMART_TIMETABLES,
      digitalBooks:
        Array.isArray(parsed.digitalBooks) && parsed.digitalBooks.length > 0
          ? parsed.digitalBooks
          : DEFAULT_DIGITAL_BOOKS,
      bookAccessRecords: Array.isArray(parsed.bookAccessRecords)
        ? parsed.bookAccessRecords
        : [],
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : seed.submissions,
      formSubmissions: Array.isArray(parsed.formSubmissions)
        ? parsed.formSubmissions
        : seed.formSubmissions,
      groups: Array.isArray(parsed.groups) ? parsed.groups : seed.groups,
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : seed.invoices,
      meetings: Array.isArray(parsed.meetings) ? parsed.meetings : seed.meetings,
      messages: Array.isArray(parsed.messages) ? parsed.messages : seed.messages,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : seed.notifications,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : seed.sessions,
      activityTimeline:
        Array.isArray(parsed.activityTimeline) && parsed.activityTimeline.length
          ? parsed.activityTimeline
          : seed.activityTimeline,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : seed.auditLogs,
      offlineQueue: Array.isArray(parsed.offlineQueue) ? parsed.offlineQueue : [],
      transportStudents: Array.isArray(parsed.transportStudents) ? parsed.transportStudents : undefined,
      absenceRequests: Array.isArray(parsed.absenceRequests) ? parsed.absenceRequests : [],
      transportFares:
        Array.isArray(parsed.transportFares) && parsed.transportFares.length > 0
          ? parsed.transportFares
          : seed.transportFares,
      transportSignups:
        Array.isArray(parsed.transportSignups) && parsed.transportSignups.length > 0
          ? parsed.transportSignups
          : seed.transportSignups,
      transportTrafficAlerts:
        Array.isArray(parsed.transportTrafficAlerts) && parsed.transportTrafficAlerts.length > 0
          ? parsed.transportTrafficAlerts
          : seed.transportTrafficAlerts,
      chatFlags: Array.isArray(parsed.chatFlags) ? parsed.chatFlags : [],
      onboardingProgress:
        parsed.onboardingProgress && typeof parsed.onboardingProgress === 'object'
          ? parsed.onboardingProgress
          : {},
      siteConfig: parsed.siteConfig
        ? {
            ...seed.siteConfig,
            ...parsed.siteConfig,
            security: {
              ...seed.siteConfig.security,
              ...(parsed.siteConfig.security || {}),
            },
            twoFactor: {
              ...seed.siteConfig.twoFactor,
              ...(parsed.siteConfig.twoFactor || {}),
            },
            pricing: {
              ...seed.siteConfig.pricing,
              ...(parsed.siteConfig.pricing || {}),
            },
            homePage: {
              ...seed.siteConfig.homePage,
              ...(parsed.siteConfig.homePage || {}),
            },
            loginPage: {
              ...seed.siteConfig.loginPage,
              ...(parsed.siteConfig.loginPage || {}),
            },
            whatsapp: {
              ...seed.siteConfig.whatsapp,
              ...(parsed.siteConfig.whatsapp || {}),
            },
            customPages:
              Array.isArray(parsed.siteConfig.customPages) && parsed.siteConfig.customPages.length > 0
                ? parsed.siteConfig.customPages
                : seed.siteConfig.customPages,
            customForms:
              Array.isArray(parsed.siteConfig.customForms) && parsed.siteConfig.customForms.length > 0
                ? parsed.siteConfig.customForms
                : seed.siteConfig.customForms,
            addons: mergedAddons,
            customAppCategories: Array.isArray(parsed.siteConfig.customAppCategories)
              ? parsed.siteConfig.customAppCategories
              : [],
            curriculumFrameworks:
              Array.isArray(parsed.siteConfig.curriculumFrameworks) &&
              parsed.siteConfig.curriculumFrameworks.length > 0
                ? parsed.siteConfig.curriculumFrameworks
                : DEFAULT_CURRICULUM_FRAMEWORKS,
            activeFrameworkKey: parsed.siteConfig.activeFrameworkKey || 'cbse',
            sidebarNavOverrides:
              parsed.siteConfig.sidebarNavOverrides &&
              typeof parsed.siteConfig.sidebarNavOverrides === 'object'
                ? parsed.siteConfig.sidebarNavOverrides
                : {},
            sectionPageOverrides:
              parsed.siteConfig.sectionPageOverrides &&
              typeof parsed.siteConfig.sectionPageOverrides === 'object'
                ? parsed.siteConfig.sectionPageOverrides
                : {},
          }
        : {
            ...seed.siteConfig,
            customAppCategories: [],
            curriculumFrameworks: DEFAULT_CURRICULUM_FRAMEWORKS,
            activeFrameworkKey: 'cbse',
            sidebarNavOverrides: {},
            sectionPageOverrides: {},
          },
    };
  } catch {
    return createSeedData();
  }
}

export function saveWorkspaceState(state: AppStateData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Fallback light
  }
  return 'light';
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

export function loadLastUserId(): string | null {
  try {
    return localStorage.getItem(SESSION_USER_KEY);
  } catch {
    return null;
  }
}

export function saveLastUserId(userId: string | null): void {
  try {
    if (userId) localStorage.setItem(SESSION_USER_KEY, userId);
    else localStorage.removeItem(SESSION_USER_KEY);
  } catch {
    // Ignore
  }
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflineAvatarDataUrl(userId: string, dataUrl: string): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(dataUrl, userId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Fallback safely when IndexedDB is unavailable
  }
}

export async function loadOfflineAvatarDataUrl(userId: string): Promise<string | null> {
  try {
    const db = await openOfflineDb();
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(userId);
      req.onsuccess = () => {
        db.close();
        resolve(typeof req.result === 'string' ? req.result : null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return null;
  }
}

export function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
