import React, { useEffect, useState } from 'react';
import { ShieldAlert, Eye } from 'lucide-react';
import type { SecuritySettings } from '../types/steamhub';

interface ScreenGuardOverlayProps {
  security: SecuritySettings;
  addonEnabled: boolean;
  isAuthenticated: boolean;
  viewerLabel: string;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('.allow-select, .select-all'));
}

export const ScreenGuardOverlay: React.FC<ScreenGuardOverlayProps> = ({
  security,
  addonEnabled,
  isAuthenticated,
  viewerLabel,
}) => {
  const [shieldMode, setShieldMode] = useState<'none' | 'auto' | 'locked'>('none');
  const [shieldMessage, setShieldMessage] = useState<string>('');

  const screenshotActive = addonEnabled && security.screenshotProtection;
  const blurActive = addonEnabled && security.blurOnAppSwitch && isAuthenticated;
  const contextSelectionActive = addonEnabled && security.blockContextMenuAndSelection;
  const printBlockActive = addonEnabled && security.blockPrinting;
  const watermarkActive = addonEnabled && security.watermarkVideosAndPages && isAuthenticated;

  useEffect(() => {
    document.body.classList.toggle('steamhub-capture-guard', contextSelectionActive);
    document.documentElement.classList.toggle('steamhub-print-block', printBlockActive);
    return () => {
      document.body.classList.remove('steamhub-capture-guard');
      document.documentElement.classList.remove('steamhub-print-block');
    };
  }, [contextSelectionActive, printBlockActive]);

  useEffect(() => {
    if (!screenshotActive && !blurActive && !contextSelectionActive && !printBlockActive) {
      setShieldMode('none');
      return;
    }

    const triggerLockedShield = (msg: string) => {
      setShieldMessage(msg);
      setShieldMode('locked');
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText('').catch(() => undefined);
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (!contextSelectionActive) return;
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
    };

    const handleCopyOrCut = (e: ClipboardEvent) => {
      if (!contextSelectionActive) return;
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
    };

    const handleDragStart = (e: DragEvent) => {
      if (!contextSelectionActive) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'IMG' || el.tagName === 'VIDEO')) {
        e.preventDefault();
      }
    };

    const handleKeyGuard = (e: KeyboardEvent) => {
      const key = e.key || '';
      const lower = key.toLowerCase();
      const mod = e.metaKey || e.ctrlKey;

      const isPrintScreen = key === 'PrintScreen' || e.code === 'PrintScreen';
      const isMacShot = e.metaKey && e.shiftKey && ['3', '4', '5'].includes(key);
      const isWinSnip = (e.metaKey || e.ctrlKey) && e.shiftKey && lower === 's';
      const isPrintCmd = mod && lower === 'p';
      const isSavePage = mod && lower === 's';

      if (screenshotActive && (isPrintScreen || isMacShot || isWinSnip || isSavePage)) {
        e.preventDefault();
        e.stopPropagation();
        triggerLockedShield(
          'Screen capture, page saving, and snapshot shortcuts are restricted on SteamHub.'
        );
        return;
      }

      if (printBlockActive && isPrintCmd) {
        e.preventDefault();
        e.stopPropagation();
        triggerLockedShield('Printing and PDF export are disabled by your administrator.');
      }
    };

    const handleBeforePrint = () => {
      if (!printBlockActive) return;
      triggerLockedShield('Printing is disabled by your administrator.');
    };

    const handleVisibilityChange = () => {
      if (!blurActive) return;
      if (document.hidden) {
        setShieldMessage('Protected SteamHub view paused while window is hidden.');
        setShieldMode((curr) => (curr === 'locked' ? 'locked' : 'auto'));
      } else {
        setShieldMode((curr) => (curr === 'auto' ? 'none' : curr));
      }
    };

    const handleWindowBlur = () => {
      if (!blurActive) return;
      // Allow learners to interact cleanly inside Innovator Hub iframes (Snap!, Wokwi, GeoGebra)
      if (document.activeElement?.tagName === 'IFRAME') return;
      setShieldMessage('SteamHub content shielded while application is unfocused.');
      setShieldMode((curr) => (curr === 'locked' ? 'locked' : 'auto'));
    };

    const handleWindowFocus = () => {
      setShieldMode((curr) => (curr === 'auto' ? 'none' : curr));
    };

    window.addEventListener('keydown', handleKeyGuard, true);
    window.addEventListener('keyup', handleKeyGuard, true);
    window.addEventListener('contextmenu', handleContextMenu, true);
    window.addEventListener('copy', handleCopyOrCut, true);
    window.addEventListener('cut', handleCopyOrCut, true);
    window.addEventListener('dragstart', handleDragStart, true);
    window.addEventListener('beforeprint', handleBeforePrint);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      window.removeEventListener('keydown', handleKeyGuard, true);
      window.removeEventListener('keyup', handleKeyGuard, true);
      window.removeEventListener('contextmenu', handleContextMenu, true);
      window.removeEventListener('copy', handleCopyOrCut, true);
      window.removeEventListener('cut', handleCopyOrCut, true);
      window.removeEventListener('dragstart', handleDragStart, true);
      window.removeEventListener('beforeprint', handleBeforePrint);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [screenshotActive, blurActive, contextSelectionActive, printBlockActive]);

  return (
    <>
      {watermarkActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 overflow-hidden select-none opacity-[0.032] dark:opacity-[0.045]"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-24 -rotate-12 scale-110 py-14 px-8">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className="font-mono text-[11px] font-semibold tracking-wider text-slate-900 dark:text-slate-100 whitespace-nowrap truncate max-w-[260px] mx-auto text-center"
              >
                {viewerLabel}
              </div>
            ))}
          </div>
        </div>
      )}

      {shieldMode !== 'none' && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Capture protection privacy shield"
          className="fixed inset-0 z-[100] bg-slate-950/98 backdrop-blur-2xl flex items-center justify-center p-6 text-white"
        >
          <div className="max-w-md w-full rounded-xl border border-slate-800 bg-[#0F172A] p-6 text-center space-y-4">
            <div className="w-11 h-11 rounded-lg bg-[#3B5BDB]/20 text-sky-300 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold text-white">Protected Screen Shield Active</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {shieldMessage ||
                'SteamHub screenshot, print, and inactive-window deterrence is active.'}
            </p>
            <p className="text-xs font-mono text-slate-400">
              Viewer session: {viewerLabel}
            </p>
            <button
              type="button"
              onClick={() => setShieldMode('none')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
              Return to workspace
            </button>
          </div>
        </div>
      )}
    </>
  );
};
