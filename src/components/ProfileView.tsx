import React, { useEffect, useState } from 'react';
import { BellRing, Lock, Moon, Sun, Upload, RefreshCw, ShieldCheck, Smartphone, Mail } from 'lucide-react';
import type { RegionName, TwoFactorPolicy, UserRecord } from '../types/steamhub';
import { ROLE_LABELS } from '../utils/rbac';
import { AVATAR_CHOICES, REGIONS } from '../data/seedData';
import { loadOfflineAvatarDataUrl, saveOfflineAvatarDataUrl } from '../utils/storage';
import { useOnlineStatus, type PushPermissionState } from '../hooks/usePWA';
import { getAuthHeaders } from '../lib/authHeaders';
import { Avatar } from './Avatar';
import { PWAInstallButton } from './PWAControls';
import { QrMatrixSvg } from './QrBarcodeSvg';

interface ProfileViewProps {
  activeUser: UserRecord;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  pushPermission: PushPermissionState;
  onEnablePush: () => Promise<PushPermissionState>;
  offlineQueueCount: number;
  offlineSavedLessonsCount: number;
  onSyncNow: () => void;
  hasServerAuth?: boolean;
  twoFactorAddonEnabled?: boolean;
  twoFactorPolicy?: TwoFactorPolicy;
  availableRegions?: string[];
  onUpdateProfile: (updates: {
    nickname: string;
    bio: string;
    region: Exclude<RegionName, 'All Regions'>;
    avatarEmoji: string;
    avatarUrl?: string;
  }) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  activeUser,
  theme,
  onToggleTheme,
  pushPermission,
  onEnablePush,
  offlineQueueCount,
  offlineSavedLessonsCount,
  onSyncNow,
  hasServerAuth = false,
  twoFactorAddonEnabled = true,
  twoFactorPolicy,
  availableRegions,
  onUpdateProfile,
}) => {
  const regionOptions = availableRegions && availableRegions.length > 0 ? availableRegions : [...REGIONS];
  const isOnline = useOnlineStatus();
  const [displayName] = useState(activeUser.displayName);
  const [nickname, setNickname] = useState(activeUser.nickname || '');
  const [bio, setBio] = useState(activeUser.bio || '');
  const [region, setRegion] = useState<Exclude<RegionName, 'All Regions'>>(activeUser.region);
  const [avatarEmoji, setAvatarEmoji] = useState(activeUser.avatarEmoji || '⭐');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(activeUser.avatarUrl);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // 2FA management state
  const [totpEnabled, setTotpEnabled] = useState(Boolean(activeUser.twoFactorEnabled && activeUser.twoFactorMethod === 'totp'));
  const [emailOtpEnabled, setEmailOtpEnabled] = useState(Boolean(activeUser.twoFactorEnabled && activeUser.twoFactorMethod === 'email'));
  const [totpSetup, setTotpSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [totpVerifyCode, setTotpVerifyCode] = useState('');
  const [emailVerifyCode, setEmailVerifyCode] = useState('');
  const [emailCodeSentNote, setEmailCodeSentNote] = useState<string | null>(null);
  const [twoFaMsg, setTwoFaMsg] = useState<string | null>(null);

  const canEditProfile = activeUser.accessPolicy?.canEditProfile !== false;
  const canSaveOffline = activeUser.accessPolicy?.canSaveOffline !== false;

  useEffect(() => {
    setNickname(activeUser.nickname || '');
    setBio(activeUser.bio || '');
    setRegion(activeUser.region);
    setAvatarEmoji(activeUser.avatarEmoji || '⭐');
    setAvatarUrl(activeUser.avatarUrl);
    loadOfflineAvatarDataUrl(activeUser.id).then((local) => {
      if (local) setAvatarUrl(local);
    });
  }, [activeUser.id, activeUser.nickname, activeUser.bio, activeUser.region, activeUser.avatarEmoji, activeUser.avatarUrl]);

  useEffect(() => {
    if (!hasServerAuth || !twoFactorAddonEnabled) return;
    getAuthHeaders()
      .then((headers) => fetch('/api/2fa/status', { headers, credentials: 'same-origin' }))
      .then((resp) => (resp.ok ? resp.json() : null))
      .then((st) => {
        if (st) {
          setTotpEnabled(Boolean(st.totpEnabled));
          setEmailOtpEnabled(Boolean(st.emailOtpEnabled));
        }
      })
      .catch(() => undefined);
  }, [hasServerAuth, twoFactorAddonEnabled, activeUser.id]);

  const handleStartTotpSetup = async () => {
    setTwoFaMsg(null);
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const resp = await fetch('/api/2fa/totp/setup', { method: 'POST', headers, credentials: 'same-origin' });
      const d = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setTwoFaMsg(d.error || 'Sign in with password to enroll authenticator app.');
        return;
      }
      setTotpSetup({ secret: d.secret, otpauthUri: d.otpauthUri });
    } catch {
      setTwoFaMsg('Unable to connect to 2FA server.');
    }
  };

  const handleConfirmTotpSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFaMsg(null);
    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
    const resp = await fetch('/api/2fa/totp/confirm', {
      method: 'POST',
      headers,
      credentials: 'same-origin',
      body: JSON.stringify({ code: totpVerifyCode }),
    });
    const d = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      setTwoFaMsg(d.error || 'Invalid authenticator code.');
      return;
    }
    setTotpEnabled(true);
    setTotpSetup(null);
    setTotpVerifyCode('');
    setTwoFaMsg('Authenticator App 2FA enabled on your account.');
  };

  const handleSendEnableEmailOtp = async () => {
    setTwoFaMsg(null);
    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
    const resp = await fetch('/api/2fa/email/send', { method: 'POST', headers, credentials: 'same-origin' });
    const d = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      setTwoFaMsg(d.error || 'Sign in with password to verify email OTP.');
      return;
    }
    setEmailCodeSentNote(
      d.sandboxCode
        ? `Code sent to ${d.maskedEmail} (Preview OTP: ${d.sandboxCode}).`
        : `Code sent to ${d.maskedEmail}.`
    );
  };

  const handleConfirmEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
    const resp = await fetch('/api/2fa/email/enable', {
      method: 'POST',
      headers,
      credentials: 'same-origin',
      body: JSON.stringify({ code: emailVerifyCode }),
    });
    const d = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      setTwoFaMsg(d.error || 'Invalid verification code.');
      return;
    }
    setEmailOtpEnabled(true);
    setEmailVerifyCode('');
    setEmailCodeSentNote(null);
    setTwoFaMsg('Email OTP 2FA enabled on your account.');
  };

  const handleDisable2fa = async (method: 'totp' | 'email') => {
    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
    const resp = await fetch('/api/2fa/disable', {
      method: 'POST',
      headers,
      credentials: 'same-origin',
      body: JSON.stringify({ method }),
    });
    if (resp.ok) {
      if (method === 'totp') setTotpEnabled(false);
      else setEmailOtpEnabled(false);
      setTwoFaMsg(`Disabled ${method === 'totp' ? 'Authenticator App' : 'Email OTP'} 2FA.`);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canEditProfile) return;
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 4 * 1024 * 1024) {
      setSavedMsg('Please select an image smaller than 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
        await saveOfflineAvatarDataUrl(activeUser.id, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    if (newPassword !== confirmNewPassword) {
      setPasswordMsg({ ok: false, text: 'New passwords do not match.' });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordMsg({ ok: false, text: 'Password must be at least 6 characters.' });
      return;
    }
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const resp = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const d = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setPasswordMsg({ ok: false, text: d.error || 'Failed to update password.' });
        return;
      }
      setPasswordMsg({ ok: true, text: 'Password successfully updated.' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch {
      setPasswordMsg({ ok: false, text: 'Network error updating password.' });
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditProfile) return;
    onUpdateProfile({
      nickname: nickname.trim(),
      bio: bio.trim(),
      region,
      avatarEmoji,
      avatarUrl,
    });
    setSavedMsg('Profile saved to device and synced.');
    setTimeout(() => setSavedMsg(null), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Account & preferences
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          My profile
        </h1>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-5"
        >
          <div className="flex items-center gap-4">
            <Avatar name={displayName} emoji={avatarEmoji} src={avatarUrl} size="xl" />
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {displayName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {ROLE_LABELS[activeUser.role]} · {activeUser.email}
              </p>
              {canEditProfile ? (
                <label className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B5BDB] dark:text-[#6384FF] hover:underline cursor-pointer">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Upload photo
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>
              ) : (
                <p className="mt-2 inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-300">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  Profile editing locked by administrator
                </p>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Choose an avatar
            </p>
            <div className="grid grid-cols-6 gap-2">
              {AVATAR_CHOICES.map((choice) => {
                const selected = choice.url ? avatarUrl === choice.url : !avatarUrl && avatarEmoji === choice.emoji;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={!canEditProfile}
                    onClick={() => {
                      setAvatarEmoji(choice.emoji);
                      setAvatarUrl(choice.url);
                    }}
                    title={choice.label}
                    aria-label={`Select ${choice.label} avatar`}
                    className={`h-12 rounded-lg border flex items-center justify-center overflow-hidden transition-colors disabled:opacity-50 cursor-pointer ${
                      selected
                        ? 'border-[#3B5BDB] dark:border-[#6384FF] bg-blue-50 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {choice.url ? (
                      <img src={choice.url} alt={choice.label} className="w-full h-full object-cover object-top" />
                    ) : (
                      <span className="text-xl">{choice.emoji}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Full name (Locked)
              </span>
              <div className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 px-3 py-2 text-sm text-slate-700 dark:text-slate-300 flex items-center justify-between">
                <span className="font-medium truncate">{activeUser.displayName}</span>
                <span className="shrink-0 text-xs text-amber-700 dark:text-amber-400 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  Locked
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Full name cannot be changed by users.
              </p>
            </div>
            <div>
              <label htmlFor="prof-nickname" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nickname / Preferred name
              </label>
              <input
                id="prof-nickname"
                disabled={!canEditProfile}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Enter nickname"
                maxLength={60}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-region" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Regional hub
              </label>
              <select
                id="prof-region"
                disabled={!canEditProfile}
                value={region}
                onChange={(e) => setRegion(e.target.value as Exclude<RegionName, 'All Regions'>)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                {regionOptions.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prof-bio" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Short bio
              </label>
              <input
                id="prof-bio"
                disabled={!canEditProfile}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={200}
                placeholder="Brief intro..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-60"
              />
            </div>
          </div>

          {savedMsg && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{savedMsg}</p>
          )}

          {canEditProfile && (
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white text-sm font-semibold cursor-pointer"
            >
              Save profile
            </button>
          )}
        </form>

        {/* Change Password & Preferences card */}
        <div className="lg:col-span-5 space-y-5">
          {hasServerAuth && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
                Change Password
              </h2>
              <form onSubmit={handlePasswordChange} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Current Password</label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">New Password (min 6 chars)</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Confirm New Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
                  />
                </div>
                {passwordMsg && (
                  <p className={`font-semibold ${passwordMsg.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                    {passwordMsg.text}
                  </p>
                )}
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 text-white font-semibold cursor-pointer"
                >
                  Update Password
                </button>
              </form>
            </section>
          )}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Display & alerts
            </h2>
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Appearance</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Currently using {theme} mode
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                {theme === 'dark' ? 'Light mode' : 'Dark mode'}
              </button>
            </div>

            <div className="border-t border-slate-100 dark:border-slate-800 pt-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Push notifications</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Status: {pushPermission}
                </div>
              </div>
              {pushPermission !== 'granted' && (
                <button
                  type="button"
                  onClick={onEnablePush}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
                  Enable
                </button>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3.5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Offline storage & profile scope
            </h2>
            <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
              <div>Connection: {isOnline ? 'Online' : 'Offline — serving cached copy'}</div>
              <div className="font-mono tabular-nums">Cached lessons: {offlineSavedLessonsCount}</div>
              <div className="font-mono tabular-nums">Pending sync items: {offlineQueueCount}</div>
              <div>
                Offline saving: {canSaveOffline ? 'Allowed for text lessons' : 'Disabled by admin policy'}
              </div>
              {activeUser.courseIds.length > 0 && (
                <div>Assigned courses: {activeUser.courseIds.join(' · ')}</div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {canSaveOffline && (
                <button
                  type="button"
                  onClick={onSyncNow}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Sync offline cache
                </button>
              )}
              <PWAInstallButton compact />
            </div>
          </section>

          {twoFactorAddonEnabled && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
                  Two-Factor Authentication (2FA)
                </h2>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  Policy: {twoFactorPolicy?.enforcement || 'optional'}
                </span>
              </div>

              {twoFaMsg && (
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {twoFaMsg}
                </p>
              )}

              {!hasServerAuth ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sign in with your account username and password (instead of offline role preview) to configure server-verified Authenticator App or Email OTP 2FA.
                </p>
              ) : (
                <div className="space-y-4 text-xs">
                  {/* Authenticator App TOTP */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                        <Smartphone className="w-3.5 h-3.5 text-[#3B5BDB]" aria-hidden="true" />
                        Authenticator App (TOTP)
                      </span>
                      {totpEnabled ? (
                        <button
                          type="button"
                          onClick={() => void handleDisable2fa('totp')}
                          className="text-red-600 dark:text-red-400 font-semibold hover:underline cursor-pointer"
                        >
                          Enabled · Disable
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleStartTotpSetup()}
                          className="text-[#3B5BDB] dark:text-[#7493FF] font-semibold hover:underline cursor-pointer"
                        >
                          Set up QR code
                        </button>
                      )}
                    </div>

                    {totpSetup && (
                      <form onSubmit={handleConfirmTotpSetup} className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-3">
                          <QrMatrixSvg value={totpSetup.otpauthUri} sizePx={96} label="Authenticator setup QR" />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              Scan with Authenticator App
                            </div>
                            <div className="font-mono text-[11px] break-all text-slate-600 dark:text-slate-300">
                              Secret: {totpSetup.secret}
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            required
                            value={totpVerifyCode}
                            onChange={(e) => setTotpVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="6-digit code"
                            className="flex-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono"
                          />
                          <button
                            type="submit"
                            className="rounded-md bg-[#3B5BDB] text-white px-3 py-1.5 font-semibold cursor-pointer"
                          >
                            Verify & enable
                          </button>
                        </div>
                      </form>
                    )}
                  </div>

                  {/* Email OTP */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                        <Mail className="w-3.5 h-3.5 text-[#3B5BDB]" aria-hidden="true" />
                        Email Verification Code
                      </span>
                      {emailOtpEnabled ? (
                        <button
                          type="button"
                          onClick={() => void handleDisable2fa('email')}
                          className="text-red-600 dark:text-red-400 font-semibold hover:underline cursor-pointer"
                        >
                          Enabled · Disable
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleSendEnableEmailOtp()}
                          className="text-[#3B5BDB] dark:text-[#7493FF] font-semibold hover:underline cursor-pointer"
                        >
                          Send verification code
                        </button>
                      )}
                    </div>

                    {emailCodeSentNote && !emailOtpEnabled && (
                      <form onSubmit={handleConfirmEmailOtp} className="space-y-2">
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400">{emailCodeSentNote}</p>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            required
                            value={emailVerifyCode}
                            onChange={(e) => setEmailVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="6-digit OTP"
                            className="flex-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono"
                          />
                          <button
                            type="submit"
                            className="rounded-md bg-[#3B5BDB] text-white px-3 py-1.5 font-semibold cursor-pointer"
                          >
                            Enable Email OTP
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
