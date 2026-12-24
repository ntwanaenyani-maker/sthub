import React, { useEffect, useState } from 'react';
import { ExternalLink, MessageSquare, Phone, X } from 'lucide-react';
import type { RoleKey, WhatsAppConfig } from '../types/steamhub';
import { isAdminRole } from '../utils/rbac';

interface WhatsAppWidgetProps {
  config: WhatsAppConfig;
  addonEnabled: boolean;
  effectiveRole?: RoleKey;
  isLoginPage?: boolean;
  stackAboveAssistant?: boolean;
}

export function buildWhatsAppHref(phoneNumber: string, text: string): string {
  const digits = phoneNumber.replace(/\D/g, '');
  const cleanDigits = digits.length >= 7 ? digits : '27115550148';
  const msg = encodeURIComponent(text.trim() || 'Hello SteamHub Support');
  return `https://wa.me/${cleanDigits}?text=${msg}`;
}

export const WhatsAppWidget: React.FC<WhatsAppWidgetProps> = ({
  config,
  addonEnabled,
  effectiveRole = 'learner',
  isLoginPage = false,
  stackAboveAssistant = false,
}) => {
  const [open, setOpen] = useState(false);
  const [draftMsg, setDraftMsg] = useState(config.prefillTemplate || '');

  useEffect(() => {
    setDraftMsg(config.prefillTemplate || '');
  }, [config.prefillTemplate]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (!addonEnabled || !config.enabled) return null;
  if (isLoginPage && !config.showOnLoginPage) return null;

  const rolePermitted =
    isLoginPage ||
    isAdminRole(effectiveRole) ||
    config.allowedRoles === 'all' ||
    config.allowedRoles.includes(effectiveRole);

  if (!rolePermitted) return null;

  const posClass = stackAboveAssistant ? 'bottom-20 right-5' : 'bottom-5 right-5';
  const waHref = buildWhatsAppHref(config.phoneNumber, draftMsg);

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Open ${config.buttonLabel || 'WhatsApp Support'}`}
          className={`fixed ${posClass} z-40 inline-flex items-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 text-sm font-semibold shadow-lg transition-colors cursor-pointer`}
        >
          <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline whitespace-nowrap">
            {config.buttonLabel || 'WhatsApp Support'}
          </span>
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="WhatsApp Campus Support"
          className={`fixed ${stackAboveAssistant ? 'bottom-20' : 'bottom-4'} right-4 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-[#0F172A] shadow-2xl overflow-hidden`}
        >
          <div className="px-4 py-3 bg-emerald-700 text-white flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-bold truncate">
                <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{config.displayName || 'WhatsApp Support'}</span>
              </div>
              <p className="text-[11px] text-emerald-100 font-mono truncate">
                {config.phoneNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close WhatsApp support"
              className="p-1 rounded-lg hover:bg-emerald-600/80 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131C31] px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {config.welcomeMessage}
            </div>

            <div>
              <label
                htmlFor="wa-composer-input"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                Your message to campus desk
              </label>
              <textarea
                id="wa-composer-input"
                rows={3}
                maxLength={500}
                value={draftMsg}
                onChange={(e) => setDraftMsg(e.target.value)}
                placeholder="Type your question…"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 text-xs font-semibold transition-colors"
            >
              Continue in WhatsApp
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </section>
      )}
    </>
  );
};
