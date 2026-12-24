import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Search,
  X,
} from 'lucide-react';
import type { PlatformSettings } from '../types/steamhub';

export type DocCategory =
  | 'All'
  | 'Architecture'
  | 'Roles & Security'
  | 'Learning'
  | 'Campus Operations'
  | 'Transport';

interface VisualDocPlate {
  id: string;
  number: string;
  title: string;
  category: Exclude<DocCategory, 'All'>;
  imageUrl: string;
  imageAlt: string;
  caption: string;
  visualCallouts: string[];
  coveredModules: string[];
}

const VISUAL_DOC_PLATES: VisualDocPlate[] = [
  {
    id: 'plate-architecture',
    number: '01',
    title: 'Multi-Campus Cloud & Tenant Architecture',
    category: 'Architecture',
    imageUrl: '/src/assets/images/doc_platform_architecture_1798090434687.jpg',
    imageAlt: 'Isometric diagram of SteamHub central cloud server connected to multi-branch school campuses, database, mobile app, and laptop dashboard.',
    caption:
      'Central cloud control plane routing isolated school tenants, multi-branch campuses, PostgreSQL/TiDB persistence, and web/mobile companion clients.',
    visualCallouts: [
      'Central Cobalt Core: Express API + RBAC Policy Gate + Addon Switcher',
      'Four Campus Nodes: Isolated Multi-Branch Switching & HQ Consolidation',
      'Data Cylinder: TiDB PostgreSQL, Firebase Auth & Local Tenant Store',
      'Clients: Desktop Admin Console, Teacher Portal & PWA Mobile App',
    ],
    coveredModules: ['My School Portal', 'Multi-Branch Switcher', 'Mobile Companion', 'Pricing & Checkout'],
  },
  {
    id: 'plate-rbac',
    number: '02',
    title: 'Role Hierarchy & RBAC Access Rings',
    category: 'Roles & Security',
    imageUrl: '/src/assets/images/doc_roles_rbac_map_1798090434053.jpg',
    imageAlt: 'Concentric access control rings around a central crown shield showing seven user role nodes connected by key and lock gates.',
    caption:
      'Seven-tier permission rings radiating from the Super Administrator crown shield down to school admins, regional managers, staff, parents, and learners.',
    visualCallouts: [
      'Center Crown Shield: Super Admin Global Addons, Pricing & Documentation',
      'Inner Rings: School Admin, Regional Manager & Billing Officer Scopes',
      'Educator Ring: Teachers (Courses, Live Classes, Attendance, Grading)',
      'Outer Ring: Parents & Learners (Linked Progress, Billing & Overrides)',
    ],
    coveredModules: ['Users & RBAC', 'Profile Limits', 'Role Preview', 'Audit Log'],
  },
  {
    id: 'plate-learning',
    number: '03',
    title: 'Learning, AI Lesson Studio & Tutor Ecosystem',
    category: 'Learning',
    imageUrl: '/src/assets/images/doc_learning_ecosystem_1798090436358.jpg',
    imageAlt: 'Isometric illustration of central laptop classroom connected to coding blocks, science lab, e-book library, trophy badges, tutoring handshake, and calendar.',
    caption:
      'Unified instructional hub connecting live video classrooms, AI curriculum generation, coding labs, e-library resources, portfolios, and volunteer tutors.',
    visualCallouts: [
      'Center Classroom: Online Course Store, Zoom & Google Meet Live Classes',
      'Left Cluster: Innovator Coding Hub, Science Labs & Digital E-Library',
      'Right Cluster: Earned Badges, Alumni Mentors & Tutor / Charity Network',
      'Bottom Calendar: Parent-Teacher Bookings & Lesson Scheduling',
    ],
    coveredModules: [
      'Online Courses',
      'AI Lesson Planner',
      'Digital Library',
      'Student Portfolio',
      'Tutors & Big Brother/Sister',
    ],
  },
  {
    id: 'plate-operations',
    number: '04',
    title: 'Smart Campus Operations & Tuition Flow',
    category: 'Campus Operations',
    imageUrl: '/src/assets/images/doc_campus_operations_1798090435964.jpg',
    imageAlt: 'Four-station workflow diagram showing QR student ID scanning, cashless canteen wallet, weekly classroom timetable grid, and financial ledger receipt.',
    caption:
      'End-to-end daily campus pipeline linking QR gate check-ins, cashless tuckshop payments, clash-free timetables, payroll, and SARS-ready fee invoicing.',
    visualCallouts: [
      'Station 1: Student & Staff QR/Barcode ID Cards & Late Arrival Logs',
      'Station 2: Parent-Topped Cashless Canteen Wallet & Daily Spend Limits',
      'Station 3: Automated Conflict-Free Weekly Timetable & Lab Allocation',
      'Station 4: Tuition Invoicing, Staff Payroll & Official PDF Report Cards',
    ],
    coveredModules: [
      'QR Attendance',
      'Canteen Wallet',
      'Smart Timetable',
      'Finance & Payroll',
      'Report Cards',
    ],
  },
  {
    id: 'plate-transport',
    number: '05',
    title: 'Loctransie Live GPS Transport & Alerts',
    category: 'Transport',
    imageUrl: '/src/assets/images/doc_loctransie_transport_1798090437175.jpg',
    imageAlt: 'Aerial vector map showing a school bus with GPS radar rings moving along a cobalt route between school and home with traffic detour and mobile alert icons.',
    caption:
      'Live fleet telemetry connecting bus drivers, Google Maps traffic detours, home drop-off status, direct parent-driver chat, and emergency broadcasts.',
    visualCallouts: [
      'Origin Pin: Campus Pick-Up & Afternoon Extra-Curricular Hold Alerts',
      'Active Bus Radar: Real-Time Driver GPS Coordinates & Route Progress',
      'Amber Node: Traffic Rerouting & Breakdown Notification Trigger',
      'Edge Phones: Instant Parent Drop-Off Alerts & Two-Way Absence Chat',
    ],
    coveredModules: ['Loctransie Transport', 'WhatsApp & SMS Alerts', 'Push Notifications'],
  },
  {
    id: 'plate-security',
    number: '06',
    title: 'Zero-Trust Security, 2FA & Video Vault Pipeline',
    category: 'Roles & Security',
    imageUrl: '/src/assets/images/doc_security_2fa_flow_1798090438289.jpg',
    imageAlt: 'Dark slate security pipeline diagram illustrating login gate, two-factor authenticator ring and email OTP, sealed video vault, and multi-tenant isolation grid.',
    caption:
      'Defense-in-depth authentication pipeline enforcing Same-Origin CSRF checks, TOTP/Email OTP 2FA, signed stream-only video tokens, and tenant boundaries.',
    visualCallouts: [
      'Stage 1: Rate-Limited Auth & Same-Origin Verification Gate',
      'Stage 2: Mandatory / Optional TOTP Authenticator & 6-Digit Email OTP',
      'Stage 3: HMAC-Signed Stream-Only Video Vault & Watermark Guard',
      'Stage 4: Isolated Multi-Tenant School Storage & SSRF Webhook Filter',
    ],
    coveredModules: ['Two-Factor Auth', 'Screen Guard', 'Video Vault', 'API & Webhooks'],
  },
];

const CATEGORIES: DocCategory[] = [
  'All',
  'Architecture',
  'Roles & Security',
  'Learning',
  'Campus Operations',
  'Transport',
];

export const SuperAdminDocumentationTab: React.FC = () => {
  const [category, setCategory] = useState<DocCategory>('All');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'deck'>('grid');
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxPlate, setLightboxPlate] = useState<VisualDocPlate | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const visiblePlates = useMemo(
    () =>
      category === 'All'
        ? VISUAL_DOC_PLATES
        : VISUAL_DOC_PLATES.filter((plate) => plate.category === category),
    [category]
  );

  const safeDeckIndex = Math.min(activeIndex, Math.max(0, visiblePlates.length - 1));
  const currentDeckPlate = visiblePlates[safeDeckIndex] ?? VISUAL_DOC_PLATES[0];

  useEffect(() => {
    if (!lightboxPlate) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxPlate(null);
      } else if (e.key === 'ArrowRight') {
        const idx = VISUAL_DOC_PLATES.findIndex((p) => p.id === lightboxPlate.id);
        setLightboxPlate(VISUAL_DOC_PLATES[(idx + 1) % VISUAL_DOC_PLATES.length]);
      } else if (e.key === 'ArrowLeft') {
        const idx = VISUAL_DOC_PLATES.findIndex((p) => p.id === lightboxPlate.id);
        setLightboxPlate(
          VISUAL_DOC_PLATES[(idx - 1 + VISUAL_DOC_PLATES.length) % VISUAL_DOC_PLATES.length]
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxPlate]);

  const renderDiagramSurface = (plate: VisualDocPlate, tall = false) => {
    const failed = failedImages[plate.id];
    if (failed) {
      return (
        <div
          className={`w-full ${
            tall ? 'h-[420px]' : 'aspect-video'
          } bg-slate-100 dark:bg-slate-900 flex flex-col items-center justify-center gap-2 p-6 text-center`}
        >
          <ImageIcon className="w-8 h-8 text-slate-400" aria-hidden="true" />
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Diagram {plate.number}: {plate.title}
          </p>
        </div>
      );
    }

    return (
      <img
        src={plate.imageUrl}
        alt={plate.imageAlt}
        referrerPolicy="no-referrer"
        onError={() => setFailedImages((prev) => ({ ...prev, [plate.id]: true }))}
        className={`w-full ${
          tall ? 'max-h-[540px] object-contain bg-slate-50 dark:bg-slate-950' : 'aspect-video object-cover'
        } block transition-transform duration-200 group-hover:scale-[1.01]`}
      />
    );
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Super Admin Visual Reference · 6 System Architecture & Workflow Diagrams
            </p>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Visual Application Documentation
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Image-first architecture plates illustrating tenancy, RBAC rings, learning ecosystems, campus workflows, Loctransie GPS tracking, and security gates. Click any diagram to inspect full-screen.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start shrink-0">
            <button
              type="button"
              onClick={() => setLayoutMode('grid')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                layoutMode === 'grid'
                  ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              Diagram Grid
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('deck')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                layoutMode === 'deck'
                  ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              Slide Walkthrough
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/90 w-fit">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setActiveIndex(0);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {layoutMode === 'grid' ? (
        <div className="grid lg:grid-cols-2 gap-6">
          {visiblePlates.map((plate) => (
            <article
              key={plate.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-hidden flex flex-col"
            >
              <div className="relative group border-b border-slate-200 dark:border-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setLightboxPlate(plate)}
                  className="block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3B5BDB]"
                  aria-label={`Inspect diagram ${plate.number}: ${plate.title}`}
                >
                  {renderDiagramSurface(plate)}
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxPlate(plate)}
                  className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900/85 hover:bg-slate-900 text-white px-2.5 py-1.5 text-[11px] font-semibold backdrop-blur-xs cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Expand
                </button>
              </div>

              <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>Plate {plate.number}</span>
                    <span aria-hidden="true">·</span>
                    <span>{plate.category}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {plate.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {plate.caption}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <ul className="grid sm:grid-cols-2 gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                    {plate.visualCallouts.map((callout, idx) => (
                      <li key={idx} className="leading-snug">
                        <span className="font-mono text-[#3B5BDB] dark:text-[#7493FF] mr-1.5 tabular-nums">
                          0{idx + 1}.
                        </span>
                        {callout}
                      </li>
                    ))}
                  </ul>
                  <div className="pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Modules: {plate.coveredModules.join(' · ')}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <Layers className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              <span>
                Slide {safeDeckIndex + 1} of {visiblePlates.length}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {currentDeckPlate.title}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((safeDeckIndex - 1 + visiblePlates.length) % visiblePlates.length)
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Previous
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((safeDeckIndex + 1) % visiblePlates.length)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="relative group border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setLightboxPlate(currentDeckPlate)}
              className="block w-full cursor-pointer"
              aria-label={`Open full screen diagram for ${currentDeckPlate.title}`}
            >
              {renderDiagramSurface(currentDeckPlate, true)}
            </button>
          </div>

          <div className="p-5 grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-2">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Plate {currentDeckPlate.number} · {currentDeckPlate.category}
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {currentDeckPlate.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {currentDeckPlate.caption}
              </p>
              <p className="pt-1 text-xs text-slate-500 dark:text-slate-400">
                Covered Modules: {currentDeckPlate.coveredModules.join(' · ')}
              </p>
            </div>
            <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-5">
              {currentDeckPlate.visualCallouts.map((callout, idx) => (
                <li key={idx} className="leading-relaxed">
                  <span className="font-mono text-[#3B5BDB] dark:text-[#7493FF] mr-1.5 tabular-nums">
                    0{idx + 1}.
                  </span>
                  {callout}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {lightboxPlate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Visual diagram: ${lightboxPlate.title}`}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          onClick={() => setLightboxPlate(null)}
        >
          <div
            className="w-full max-w-6xl rounded-xl border border-slate-700 bg-white dark:bg-[#0F172A] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Plate {lightboxPlate.number} · {lightboxPlate.category}
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  {lightboxPlate.title}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const idx = VISUAL_DOC_PLATES.findIndex((p) => p.id === lightboxPlate.id);
                    setLightboxPlate(
                      VISUAL_DOC_PLATES[
                        (idx - 1 + VISUAL_DOC_PLATES.length) % VISUAL_DOC_PLATES.length
                      ]
                    );
                  }}
                  aria-label="Previous diagram"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const idx = VISUAL_DOC_PLATES.findIndex((p) => p.id === lightboxPlate.id);
                    setLightboxPlate(VISUAL_DOC_PLATES[(idx + 1) % VISUAL_DOC_PLATES.length]);
                  }}
                  aria-label="Next diagram"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxPlate(null)}
                  aria-label="Close diagram preview"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950 flex items-center justify-center max-h-[70vh] overflow-hidden">
              <img
                src={lightboxPlate.imageUrl}
                alt={lightboxPlate.imageAlt}
                referrerPolicy="no-referrer"
                className="max-h-[70vh] w-full object-contain"
              />
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span>{lightboxPlate.caption}</span>
              <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                Use Arrow keys or Esc
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface SuperAdminReadmeTabProps {
  siteConfig: PlatformSettings;
}

export const SuperAdminReadmeTab: React.FC<SuperAdminReadmeTabProps> = ({ siteConfig }) => {
  const [viewFormat, setViewFormat] = useState<'structured' | 'raw'>('structured');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const readmeText = useMemo(() => {
    const enabledCount = siteConfig.addons.filter((a) => a.enabled).length;
    const totalCount = siteConfig.addons.length;
    const superAddonLines = siteConfig.addons
      .filter((a) => a.superAdminOnly)
      .map(
        (a) =>
          `- [${a.enabled ? 'ENABLED ' : 'DISABLED'}] ${a.name} (${a.id}) — R${
            a.priceMonthlyZar ?? 0
          }/mo | R${a.priceAnnualZar ?? 0}/yr\n  ${a.description}`
      )
      .join('\n');

    const coreAddonLines = siteConfig.addons
      .filter((a) => !a.superAdminOnly)
      .map(
        (a) =>
          `- [${a.enabled ? 'ENABLED ' : 'DISABLED'}] ${a.name} (${a.id}) — ${a.category}\n  ${a.description}`
      )
      .join('\n');

    return `# SteamHub — Multi-Tenant Smart School & STEAM Learning Platform
========================================================================

1. OVERVIEW
-----------
SteamHub is a multi-campus Smart School SaaS and STEAM learning platform designed
for school networks, teachers, learners, parents, and regional administrators.
Super Administrators govern global module availability, ZAR subscription pricing,
multi-school tenant registration, RBAC profile policies, and security controls.

2. CORE TECHNOLOGY STACK
------------------------
- Frontend: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Recharts
- Backend: Node.js + Express (server.ts), tsx runtime
- Persistence: TiDB Cloud / PostgreSQL (pg), Firebase Auth + Firestore rules,
  file-backed site/school configuration stores, and tenant workspace storage
- AI & PWA: @google/genai (Gemini server-side assistant & AI lesson/site builder),
  vite-plugin-pwa offline reading cache & web push alerts

3. USER ROLES & ACCESS CONTROL (RBAC)
-------------------------------------
- super_admin       : Full system governance, addon master toggles, ZAR pricing,
                      school provisioning, Documentation, and README access.
- admin             : Campus administration, user management, branch operations,
                      CMS pages/forms, analytics, and enabled campus modules.
- regional_manager  : Multi-branch oversight scoped to assigned region/campus.
- teacher           : Courses, live classes, AI lesson plans, grading, behaviour,
                      attendance scanning, and tutor/coaching participation.
- learner           : Enrolled courses, Innovator Hub tools, e-library, portfolio,
                      canteen balance, and peer/charity tutoring.
- parent            : Linked student progress, Loctransie GPS transport tracking,
                      parent-teacher bookings, canteen top-ups, and fee invoices.
- billing_officer   : Family tuition ledgers, invoices, and financial reporting.

4. SYSTEM MODULES & ADDON INVENTORY (${enabledCount}/${totalCount} ACTIVE)
------------------------------------------------------------------------
### Super Admin Controlled Smart School Modules
${superAddonLines}

### Platform & Operational Modules
${coreAddonLines}

5. SERVER API & SECURITY ARCHITECTURE
-------------------------------------
- Auth & Sessions      : /api/auth/login, /api/auth/register, /api/auth/session,
                         /api/auth/logout, /api/auth/me (HMAC signed cookies)
- Two-Factor Auth      : /api/2fa/totp/setup, /api/2fa/totp/confirm,
                         /api/2fa/email/send, /api/auth/verify-2fa (RFC 6238 TOTP)
- Tenant & Config      : /api/schools, /api/schools/register, /api/site-config,
                         /api/users, /api/users/:uid/status
- Protected Media      : /api/videos, /api/videos/token, /api/videos/stream/:videoId
                         (path-traversal checks, magic-byte validation, signed tokens)
- AI & Integrations    : /api/assistant/chat (role-scoped policy & URL sanitization),
                         /api/integrations (SSRF-validated HTTPS webhooks),
                         /api/forms/submit, /api/hub/apps, /api/hub/launch/:appId

6. ENVIRONMENT VARIABLES (.env.example)
---------------------------------------
- GEMINI_API_KEY       : Server-side Gemini API key (never exposed to browser)
- APP_URL              : Public application base URL
- SESSION_SECRET       : Minimum 32-character secret for session & token signing
- TIDB_DATABASE_URL    : Optional PostgreSQL-compatible connection URI (or TIDB_PG_*)
- OPENCODE_API_KEY / KILO_API_KEY : Optional AI builder provider gateways

7. SUPER ADMIN OPERATIONS CHECKLIST
-----------------------------------
1) Pricing & Multi-School Setup : Open "Pricing & Plans" tab to configure base
   monthly/annual ZAR pricing, extra branch fees, trial period, and self-signup.
2) Feature Toggles              : Open "Addons" tab to enable or disable any module
   globally across all navigation menus and campus APIs.
3) Security & 2FA               : Open "Security Guard" tab to enforce screen-capture
   watermarking and TOTP / Email OTP two-factor authentication.
4) Verification Commands        :
   - Type check : npm run lint
   - Build      : npm run build
   - Unit tests : npx tsx --test src/utils/rbac.test.ts server/*.test.ts
`;
  }, [siteConfig]);

  const sections = useMemo(() => {
    const blocks = readmeText.split(/\n(?=\d+\.\s[A-Z])/g);
    if (!searchQuery.trim()) return blocks;
    const q = searchQuery.trim().toLowerCase();
    return blocks.filter((block) => block.toLowerCase().includes(q));
  }, [readmeText, searchQuery]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(readmeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([readmeText], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'README.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Super Admin Plain-Text Reference · Text-Only System Manual
            </p>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              SteamHub README (Text Only)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Complete text-only specification covering architecture, 7 RBAC roles, all {siteConfig.addons.length} platform modules, API endpoints, environment variables, and operations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewFormat('structured')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewFormat === 'structured'
                    ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                Sectioned Text
              </button>
              <button
                type="button"
                onClick={() => setViewFormat('raw')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewFormat === 'raw'
                    ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                Raw README.md
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy Text
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download README.md
            </button>
          </div>
        </div>

        <div className="relative max-w-md">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter README text (e.g. Loctransie, 2FA, TiDB, RBAC)…"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>
      </section>

      {viewFormat === 'raw' ? (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] p-5 overflow-x-auto">
          <pre className="font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
            {sections.length > 0 ? sections.join('\n') : 'No README sections match your search query.'}
          </pre>
        </section>
      ) : (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] divide-y divide-slate-200 dark:divide-slate-800">
          {sections.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 dark:text-slate-400">
              No README text matches "{searchQuery}".
            </div>
          ) : (
            sections.map((block, index) => {
              const lines = block.trim().split('\n');
              const heading = lines[0] ?? '';
              const body = lines.slice(1).join('\n').replace(/^[-=]+\n?/, '').trim();
              return (
                <article key={index} className="p-5 space-y-2.5">
                  <h3 className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                    {heading}
                  </h3>
                  <pre className="font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
                    {body}
                  </pre>
                </article>
              );
            })
          )}
        </section>
      )}
    </div>
  );
};
