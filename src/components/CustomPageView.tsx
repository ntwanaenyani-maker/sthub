import React from 'react';
import {
  ArrowRight,
  ExternalLink,
  FileText,
  HelpCircle,
  Link2,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  CustomFormConfig,
  CustomPageConfig,
  FormSubmissionRecord,
  NavSection,
  RoleKey,
  UserRecord,
  WhatsAppConfig,
} from '../types/steamhub';
import { isAdminRole, isSafeActionTarget } from '../utils/rbac';
import { CustomFormRenderer } from './CustomFormRenderer';

interface CustomPageViewProps {
  pages: CustomPageConfig[];
  forms: CustomFormConfig[];
  selectedPageId: string | null;
  onSelectPage: (pageId: string) => void;
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  availableSections: NavSection[];
  whatsappConfig?: WhatsAppConfig;
  onRecordSubmission: (record: FormSubmissionRecord) => void;
  onNavigate: (section: NavSection) => void;
}

export const CustomPageView: React.FC<CustomPageViewProps> = ({
  pages,
  forms,
  selectedPageId,
  onSelectPage,
  activeUser,
  effectiveRole,
  availableSections,
  whatsappConfig,
  onRecordSubmission,
  onNavigate,
}) => {
  const isAdmin = isAdminRole(effectiveRole);
  const visiblePages = pages.filter((p) => {
    if (!p.published && !isAdmin) return false;
    if (isAdmin || p.allowedRoles === 'all') return true;
    return p.allowedRoles.includes(effectiveRole);
  });

  const activePage =
    visiblePages.find((p) => p.id === selectedPageId) || visiblePages[0] || null;

  const handleActionTarget = (target: string | undefined) => {
    if (!target || !isSafeActionTarget(target)) return;
    if (target.startsWith('#section:')) {
      const sec = target.slice('#section:'.length) as NavSection;
      if (availableSections.includes(sec)) {
        onNavigate(sec);
      }
      return;
    }
    window.location.assign(target);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Published Campus Pages · Role-Scoped Resources & Embedded Forms
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {activePage ? activePage.title : 'Custom pages'}
          </h1>
          {activePage?.subtitle && (
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {activePage.subtitle}
            </p>
          )}
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            Edit custom pages
          </button>
        )}
      </div>

      {/* Page Switcher */}
      {visiblePages.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {visiblePages.map((pg) => {
            const active = pg.id === activePage?.id;
            return (
              <button
                key={pg.id}
                type="button"
                onClick={() => onSelectPage(pg.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#3B5BDB] bg-[#3B5BDB] text-white'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {pg.navLabel || pg.title}
                {!pg.published && <span className="opacity-75">(Draft)</span>}
              </button>
            );
          })}
        </div>
      )}

      {!activePage ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-8 text-center">
          <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No custom pages published yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Administrators can create custom campus pages in Settings & Addons or with the AI Builder.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {activePage.blocks.map((blk) => {
            if (blk.kind === 'hero') {
              return (
                <section
                  key={blk.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#0F172A] text-white p-6 sm:p-8 space-y-4"
                >
                  <div className="text-xs font-mono text-sky-300 uppercase tracking-wider">
                    {activePage.slug}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{blk.title}</h2>
                  <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">{blk.body}</p>
                  {blk.ctaLabel && isSafeActionTarget(blk.ctaTarget) && (
                    <button
                      type="button"
                      onClick={() => handleActionTarget(blk.ctaTarget)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                    >
                      {blk.ctaLabel}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </section>
              );
            }

            if (blk.kind === 'callout') {
              return (
                <section
                  key={blk.id}
                  className="rounded-xl border border-sky-200 dark:border-sky-900 bg-sky-50/70 dark:bg-sky-950/30 p-5 flex items-start gap-3"
                >
                  <ShieldCheck className="w-5 h-5 text-[#3B5BDB] dark:text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {blk.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {blk.body}
                    </p>
                  </div>
                </section>
              );
            }

            if (blk.kind === 'faq') {
              return (
                <section
                  key={blk.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-[#3B5BDB] dark:text-[#7493FF]" aria-hidden="true" />
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {blk.title}
                    </h3>
                  </div>
                  {blk.body && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">{blk.body}</p>
                  )}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(blk.items || []).map((item, idx) => (
                      <div key={`${blk.id}-${idx}`} className="py-3 first:pt-0 last:pb-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {item.label}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {item.value}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              );
            }

            if (blk.kind === 'links') {
              return (
                <section
                  key={blk.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-[#3B5BDB] dark:text-[#7493FF]" aria-hidden="true" />
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {blk.title}
                    </h3>
                  </div>
                  {blk.body && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">{blk.body}</p>
                  )}
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {(blk.items || [])
                      .filter((it) => isSafeActionTarget(it.value))
                      .map((item, idx) => {
                        const isInternal = item.value.startsWith('#section:');
                        if (isInternal) {
                          return (
                            <button
                              key={`${blk.id}-lnk-${idx}`}
                              type="button"
                              onClick={() => handleActionTarget(item.value)}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-[#3B5BDB] cursor-pointer"
                            >
                              <span className="truncate">{item.label}</span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            </button>
                          );
                        }
                        return (
                          <a
                            key={`${blk.id}-lnk-${idx}`}
                            href={item.value}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-[#3B5BDB]"
                          >
                            <span className="truncate">{item.label}</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          </a>
                        );
                      })}
                  </div>
                </section>
              );
            }

            if (blk.kind === 'form') {
              const targetForm = forms.find((f) => f.id === blk.formId && (f.published || isAdmin));
              return (
                <section
                  key={blk.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-4"
                >
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {blk.title || targetForm?.title || 'Embedded Form'}
                    </h3>
                    {blk.body && (
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{blk.body}</p>
                    )}
                  </div>
                  {targetForm ? (
                    <CustomFormRenderer
                      key={targetForm.id}
                      form={targetForm}
                      activeUser={activeUser}
                      effectiveRole={effectiveRole}
                      whatsappConfig={whatsappConfig}
                      onRecordSubmission={onRecordSubmission}
                    />
                  ) : (
                    <p className="text-xs text-slate-500">
                      This embedded form is currently unpublished or unavailable.
                    </p>
                  )}
                </section>
              );
            }

            return (
              <section
                key={blk.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-2"
              >
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {blk.title}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line">
                  {blk.body}
                </p>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
