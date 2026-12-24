import React from 'react';
import {
  ArrowRight,
  ExternalLink,
  Globe,
  Lock,
  Palette,
  Play,
  SlidersHorizontal,
  Sparkles,
  Megaphone,
  Upload,
  Video,
} from 'lucide-react';
import type {
  AccentThemeKey,
  ContentItem,
  HomePageSection,
  HomePageTheme,
  NavSection,
  PlatformSettings,
  RoleKey,
  SchoolOrganization,
  UserRecord,
} from '../types/steamhub';
import { isAdminRole, isSafeActionTarget, isSuperAdmin } from '../utils/rbac';
import { uploadHomeImageFile } from '../lib/homeImageUpload';
import { DEFAULT_BRAND_LOGO } from '../data/defaultSiteConfig';

interface HomePageViewProps {
  siteConfig: PlatformSettings;
  activeSchool?: SchoolOrganization | null;
  content: ContentItem[];
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  availableSections: NavSection[];
  hasServerAuth?: boolean;
  onNavigate: (section: NavSection) => void;
  onQuickSwitchTheme?: (theme: HomePageTheme) => void;
  onConfigReplaced?: (nextConfig: PlatformSettings, auditLabel: string) => void;
}

const ACCENT_BUTTON: Record<AccentThemeKey, string> = {
  cobalt: 'bg-[#3B5BDB] hover:bg-[#324FC4] text-white',
  teal: 'bg-teal-600 hover:bg-teal-700 text-white',
  amber: 'bg-amber-600 hover:bg-amber-700 text-white',
  crimson: 'bg-rose-600 hover:bg-rose-700 text-white',
};

const ACCENT_TEXT: Record<AccentThemeKey, string> = {
  cobalt: 'text-[#3B5BDB] dark:text-[#7493FF]',
  teal: 'text-teal-700 dark:text-teal-300',
  amber: 'text-amber-700 dark:text-amber-300',
  crimson: 'text-rose-700 dark:text-rose-300',
};

function renderSectionIcon(kind: HomePageSection['kind']) {
  switch (kind) {
    case 'video_spotlight':
      return <Video className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'announcement':
      return <Megaphone className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'callout':
      return <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />;
    default:
      return <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />;
  }
}

export const HomePageView: React.FC<HomePageViewProps> = ({
  siteConfig,
  activeSchool,
  content,
  activeUser,
  effectiveRole,
  availableSections,
  hasServerAuth = false,
  onNavigate,
  onQuickSwitchTheme,
  onConfigReplaced,
}) => {
  const [replacingHero, setReplacingHero] = React.useState(false);
  const [replaceError, setReplaceError] = React.useState<string | null>(null);
  const schoolHome =
    activeSchool && activeSchool.id !== 'sch-steam4kids' ? activeSchool.customHomePage : undefined;
  const homePage = schoolHome
    ? {
        ...siteConfig.homePage,
        theme: schoolHome.theme,
        eyebrow: schoolHome.eyebrow,
        headline: schoolHome.headline,
        subheadline: schoolHome.subheadline,
        primaryCtaLabel: schoolHome.primaryCtaLabel,
        heroImageUrl: schoolHome.heroImageUrl || siteConfig.homePage.heroImageUrl,
        footerNote: schoolHome.footerNote,
      }
    : siteConfig.homePage;

  const isMidnight = homePage.theme === 'midnight';
  const canAdmin = isAdminRole(effectiveRole);
  const canReplaceImages = isSuperAdmin(effectiveRole) && Boolean(onConfigReplaced) && !schoolHome;

  const handleHeroUpload = async (file: File | undefined) => {
    if (!file || !onConfigReplaced || !canReplaceImages) return;
    setReplaceError(null);
    setReplacingHero(true);
    try {
      const result = await uploadHomeImageFile(file, 'hero', hasServerAuth);
      const nextConfig: PlatformSettings = result.config || {
        ...siteConfig,
        homePage: {
          ...siteConfig.homePage,
          heroImageUrl: result.imageUrl,
          updatedAt: new Date().toISOString(),
        },
        updatedAt: new Date().toISOString(),
      };
      onConfigReplaced(nextConfig, 'Replaced Home Page hero image');
    } catch (err) {
      setReplaceError(err instanceof Error ? err.message : 'Unable to replace Home Page image.');
    } finally {
      setReplacingHero(false);
    }
  };
  const linkedExternalSite =
    activeSchool?.websiteMode === 'external_link' && isSafeActionTarget(activeSchool.externalWebsiteUrl)
      ? activeSchool.externalWebsiteUrl
      : undefined;

  const visibleSections = homePage.sections.filter((s) => s.visible);
  const videoCourses = content.filter((c) => c.kind === 'video' && c.status === 'published').slice(0, 3);
  const canOpenVideo =
    availableSections.includes('content') &&
    (canAdmin || activeUser.accessPolicy?.canViewVideos !== false);

  const navigateSafe = (target?: NavSection) => {
    if (!target) return;
    if (availableSections.includes(target)) {
      onNavigate(target);
    } else if (availableSections.includes('overview')) {
      onNavigate('overview');
    }
  };

  return (
    <div className="space-y-6">
      {linkedExternalSite && activeSchool && (
        <div className="rounded-xl border border-[#3B5BDB]/30 bg-blue-50/60 dark:bg-blue-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <Globe className="w-4 h-4 text-[#3B5BDB] dark:text-[#7493FF] shrink-0" aria-hidden="true" />
            <span className="text-slate-700 dark:text-slate-200">
              <strong className="text-slate-900 dark:text-white">{activeSchool.name}</strong> has linked its official school website:{' '}
              <span className="font-mono text-[#3B5BDB] dark:text-[#7493FF]">{linkedExternalSite}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={linkedExternalSite}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-1.5 text-xs font-semibold"
            >
              Visit School Website
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            {availableSections.includes('school_portal') && (
              <button
                type="button"
                onClick={() => onNavigate('school_portal')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Website Settings
              </button>
            )}
          </div>
        </div>
      )}

      {/* Admin quick studio bar */}
      {canAdmin && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <Palette className="w-4 h-4 text-[#3B5BDB] dark:text-[#7493FF] shrink-0" aria-hidden="true" />
            <span>
              Active Home Theme:{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {isMidnight ? 'Midnight Innovation Lab' : 'Editorial Studio Light'}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onQuickSwitchTheme && (
              <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                <button
                  type="button"
                  onClick={() => onQuickSwitchTheme('editorial')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    !isMidnight
                      ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Editorial Studio
                </button>
                <button
                  type="button"
                  onClick={() => onQuickSwitchTheme('midnight')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    isMidnight
                      ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Midnight Lab
                </button>
              </div>
            )}

            {canReplaceImages && (
              <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                {replacingHero ? 'Uploading…' : 'Upload & replace image'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  disabled={replacingHero}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    void handleHeroUpload(file);
                  }}
                />
              </label>
            )}

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              Edit Home Page
            </button>
          </div>
          {replaceError && (
            <div
              role="alert"
              className="w-full rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300"
            >
              {replaceError}
            </div>
          )}
        </div>
      )}

      {/* Theme-aware showcase canvas */}
      <div
        data-home-theme={homePage.theme}
        className={`rounded-2xl overflow-hidden border transition-colors ${
          isMidnight
            ? 'border-slate-800 bg-[#070D19] text-slate-100'
            : 'border-slate-200 dark:border-slate-800 bg-[#FAFAF8] dark:bg-[#11192B] text-slate-900 dark:text-slate-100'
        }`}
      >
        {/* Hero Band */}
        <section
          className={`relative p-6 sm:p-10 lg:p-12 ${
            isMidnight
              ? 'bg-[radial-gradient(ellipse_at_top_right,_rgba(59,91,219,0.22),_transparent_58%)]'
              : ''
          }`}
        >
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onNavigate('home');
                if (typeof window !== 'undefined') {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              aria-label={`Go to ${siteConfig.brandName} Home Page`}
              className="inline-flex items-center gap-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40 cursor-pointer"
            >
              <img
                src={siteConfig.brandLogoUrl || DEFAULT_BRAND_LOGO}
                alt={siteConfig.brandName}
                referrerPolicy="no-referrer"
                className="h-11 w-auto max-w-[200px] object-contain"
              />
            </button>
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase">
              <span className={isMidnight ? 'text-sky-300' : ACCENT_TEXT[siteConfig.accentColor]}>
                {homePage.eyebrow || siteConfig.brandName}
              </span>
              <span className={isMidnight ? 'text-slate-500' : 'text-slate-400'}>·</span>
              <span className={isMidnight ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}>
                {siteConfig.organizationTagline}
              </span>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">

              <h1
                className={`text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight leading-[1.08] ${
                  isMidnight ? 'text-white' : 'text-slate-950 dark:text-white'
                }`}
                style={{ textWrap: 'balance' }}
              >
                {homePage.headline}
              </h1>

              <p
                className={`text-sm sm:text-base leading-relaxed max-w-2xl ${
                  isMidnight ? 'text-slate-300' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {homePage.subheadline}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {homePage.primaryCtaLabel && availableSections.includes(homePage.primaryCtaTarget) && (
                  <button
                    type="button"
                    onClick={() => navigateSafe(homePage.primaryCtaTarget)}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${ACCENT_BUTTON[siteConfig.accentColor]}`}
                  >
                    {homePage.primaryCtaLabel}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}

                {homePage.secondaryCtaLabel && availableSections.includes(homePage.secondaryCtaTarget) && (
                  <button
                    type="button"
                    onClick={() => navigateSafe(homePage.secondaryCtaTarget)}
                    className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isMidnight
                        ? 'border-slate-700 bg-slate-900/80 text-slate-100 hover:bg-slate-800'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#162137] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {homePage.secondaryCtaLabel}
                  </button>
                )}
              </div>
            </div>

            {/* Framed studio media */}
            <div className="lg:col-span-5">
              <div
                className={`relative aspect-[16/10] rounded-xl overflow-hidden border ${
                  isMidnight
                    ? 'border-slate-700/80 bg-slate-900'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900'
                }`}
              >
                <img
                  src={homePage.heroImageUrl}
                  alt={homePage.headline}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {canReplaceImages && (
                  <label className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-900 text-white px-2.5 py-1.5 text-[11px] font-semibold backdrop-blur-xs cursor-pointer">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    {replacingHero ? 'Uploading…' : 'Replace image'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      disabled={replacingHero}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void handleHeroUpload(file);
                      }}
                    />
                  </label>
                )}
                <div
                  className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/75 to-transparent flex items-end justify-between p-4 text-xs text-white"
                >
                  <span className="font-medium truncate">
                    {homePage.heroImageCaption ||
                      `${siteConfig.brandName} · ${isMidnight ? 'Midnight Lab Theme' : 'Editorial Studio Theme'}`}
                  </span>
                  <span className="font-mono text-[11px] text-slate-200 shrink-0">
                    {homePage.heroImageBadge || 'Protected workspace'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Stats strip */}
          {homePage.stats.length > 0 && (
            <div
              className={`mt-8 pt-6 border-t grid grid-cols-2 sm:grid-cols-4 gap-5 ${
                isMidnight ? 'border-slate-800' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              {homePage.stats.map((st, idx) => (
                <div key={`${st.label}-${idx}`}>
                  <div
                    className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums ${
                      isMidnight ? 'text-white' : 'text-slate-950 dark:text-white'
                    }`}
                  >
                    {st.value}
                  </div>
                  <div
                    className={`mt-1 text-xs ${
                      isMidnight ? 'text-slate-400' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {st.label}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Editable Home Page Sections */}
        {visibleSections.length > 0 && (
          <section
            className={`px-6 sm:px-10 lg:px-12 pb-8 border-t pt-8 ${
              isMidnight ? 'border-slate-800/90 bg-[#0A1222]' : 'border-slate-200/80 dark:border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-4 mb-5">
              <h2
                className={`text-lg sm:text-xl font-bold tracking-tight ${
                  isMidnight ? 'text-white' : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {homePage.sectionsHeading || 'Featured learning highlights'}
              </h2>
              <span
                className={`text-xs font-mono tabular-nums ${
                  isMidnight ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {String(visibleSections.length).padStart(2, '0')} {homePage.sectionsCountSuffix || 'sections live'}
              </span>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              {visibleSections.map((sec, idx) => (
                <article
                  key={sec.id}
                  className={`rounded-xl border p-5 flex flex-col justify-between transition-colors ${
                    isMidnight
                      ? 'border-slate-800 bg-[#0F182D] hover:border-slate-700'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 font-semibold ${
                          isMidnight ? 'text-sky-300' : ACCENT_TEXT[siteConfig.accentColor]
                        }`}
                      >
                        {renderSectionIcon(sec.kind)}
                        {sec.badge || 'Highlight'}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>

                    <h3
                      className={`mt-3 text-base font-bold leading-snug ${
                        isMidnight ? 'text-white' : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {sec.title}
                    </h3>
                    <p
                      className={`mt-2 text-sm leading-relaxed ${
                        isMidnight ? 'text-slate-300' : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {sec.body}
                    </p>
                  </div>

                  {sec.ctaLabel && sec.ctaTarget && availableSections.includes(sec.ctaTarget) && (
                    <button
                      type="button"
                      onClick={() => navigateSafe(sec.ctaTarget)}
                      className={`mt-5 inline-flex items-center gap-1.5 text-xs font-semibold hover:underline self-start cursor-pointer ${
                        isMidnight ? 'text-sky-300' : ACCENT_TEXT[siteConfig.accentColor]
                      }`}
                    >
                      {sec.ctaLabel}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Protected Video Courses Strip */}
        {videoCourses.length > 0 && canOpenVideo && (
          <section
            className={`px-6 sm:px-10 lg:px-12 pb-8 pt-6 border-t ${
              isMidnight ? 'border-slate-800/90 bg-[#070D19]' : 'border-slate-200/80 dark:border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h2
                  className={`text-base font-bold ${
                    isMidnight ? 'text-white' : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {homePage.videosHeading || 'Stream-only video modules'}
                </h2>
                <p
                  className={`text-xs mt-0.5 ${
                    isMidnight ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {homePage.videosSubheading ||
                    'View directly inside SteamHub with download lock and watermark protection.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('content')}
                className={`text-xs font-semibold hover:underline whitespace-nowrap cursor-pointer ${
                  isMidnight ? 'text-sky-300' : ACCENT_TEXT[siteConfig.accentColor]
                }`}
              >
                {homePage.videosCtaLabel || 'Open content library'}
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {videoCourses.map((vid) => (
                <button
                  key={vid.id}
                  type="button"
                  onClick={() => onNavigate('content')}
                  className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                    isMidnight
                      ? 'border-slate-800 bg-[#0F182D] hover:border-sky-500/50'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span>{vid.courseName}</span>
                    <span className="font-mono tabular-nums">{vid.videoDurationLabel || 'HD Stream'}</span>
                  </div>
                  <div
                    className={`mt-2 text-sm font-bold flex items-center gap-2 ${
                      isMidnight ? 'text-white' : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-md bg-[#3B5BDB] text-white inline-flex items-center justify-center shrink-0">
                      <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                    </span>
                    <span className="truncate">{vid.title}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Footer note */}
        <footer
          className={`px-6 sm:px-10 lg:px-12 py-4 border-t text-xs flex flex-wrap items-center justify-between gap-2 ${
            isMidnight
              ? 'border-slate-800 text-slate-400 bg-[#050A14]'
              : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-white/70 dark:bg-[#0D1424]'
          }`}
        >
          <span>{homePage.footerNote}</span>
          <span>{homePage.footerSupportText || `Support · ${siteConfig.supportEmail}`}</span>
        </footer>
      </div>
    </div>
  );
};
