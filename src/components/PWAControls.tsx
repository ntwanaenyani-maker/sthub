import React, { useState } from 'react';
import { Download, WifiOff, RefreshCw, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWA';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        {compact ? 'Install' : 'Install App'}
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        {compact ? 'Install' : isIOS ? 'Install on iOS' : 'Install App'}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] p-6">
            <div className="flex items-start justify-between gap-4">
              <h2
                id="pwa-guide-title"
                className="text-lg font-bold text-slate-900 dark:text-slate-100"
              >
                Install SteamHub
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {isIOS
                ? 'Tap the Share button in Safari, then select Add to Home Screen to launch SteamHub offline like a native app.'
                : 'Open your browser menu (three dots or address bar icon) and select Install SteamHub or Add to Home Screen for full offline access.'}
            </p>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white py-2 text-sm font-semibold transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{
  queuedCount: number;
  onSyncNow: () => void;
}> = ({ queuedCount, onSyncNow }) => {
  const isOnline = useOnlineStatus();

  if (isOnline && queuedCount === 0) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-40 flex items-center gap-3 rounded-lg border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/90 px-3.5 py-2 text-xs font-medium text-amber-900 dark:text-amber-200 shadow-sm"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>
        {!isOnline
          ? `Offline mode · Cached data active${queuedCount > 0 ? ` · ${queuedCount} pending` : ''}`
          : `${queuedCount} offline change${queuedCount === 1 ? '' : 's'} ready to sync`}
      </span>
      {isOnline && queuedCount > 0 && (
        <button
          type="button"
          onClick={onSyncNow}
          className="inline-flex items-center gap-1 font-semibold underline cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" aria-hidden="true" />
          Sync now
        </button>
      )}
    </div>
  );
};
