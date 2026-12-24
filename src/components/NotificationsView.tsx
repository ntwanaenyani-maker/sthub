import React, { useState } from 'react';
import { BellRing, CheckCheck, Send } from 'lucide-react';
import type { NotificationItem, RegionName, RoleKey, UserRecord } from '../types/steamhub';
import { ROLE_LABELS, canBroadcastNotifications, isAdminRole } from '../utils/rbac';
import { REGIONS } from '../data/seedData';
import { formatRelativeTime } from '../utils/storage';
import type { PushPermissionState } from '../hooks/usePWA';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  availableRegions?: string[];
  pushPermission: PushPermissionState;
  onEnablePush: () => Promise<PushPermissionState>;
  onTestPush: () => void;
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
  onSendBroadcast: (payload: {
    title: string;
    body: string;
    targetRole: 'all' | RoleKey;
    targetRegion: RegionName;
    severity: 'info' | 'success' | 'warning';
  }) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  activeUser,
  effectiveRole,
  availableRegions,
  pushPermission,
  onEnablePush,
  onTestPush,
  onMarkAllRead,
  onMarkRead,
  onSendBroadcast,
}) => {
  const regionOptions = availableRegions && availableRegions.length > 0 ? availableRegions : [...REGIONS];
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [targetRole, setTargetRole] = useState<'all' | RoleKey>('all');
  const [targetRegion, setTargetRegion] = useState<RegionName>('All Regions');
  const [severity, setSeverity] = useState<'info' | 'success' | 'warning'>('info');
  const [filterUnread, setFilterUnread] = useState(false);
  const [sentNotice, setSentNotice] = useState<string | null>(null);

  const canSend = canBroadcastNotifications(effectiveRole);

  const scoped = notifications.filter((n) => {
    const visibleToUser =
      isAdminRole(effectiveRole) ||
      n.targetRole === 'all' ||
      n.targetRole === effectiveRole ||
      n.senderId === activeUser.id;
    if (!visibleToUser) return false;
    if (filterUnread && n.readBy.includes(activeUser.id)) return false;
    return true;
  });

  const handleBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    onSendBroadcast({
      title: title.trim(),
      body: body.trim(),
      targetRole,
      targetRegion,
      severity,
    });
    setTitle('');
    setBody('');
    setSentNotice('Notification delivered to inbox and push service.');
    setTimeout(() => setSentNotice(null), 3500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Push alerts and inbox
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Stay updated on quizzes, meetings, and regional announcements via browser push notifications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pushPermission === 'granted' ? (
            <button
              type="button"
              onClick={onTestPush}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Send test push
            </button>
          ) : (
            <button
              type="button"
              onClick={onEnablePush}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
              {pushPermission === 'denied' ? 'Push blocked in browser' : 'Enable push notifications'}
            </button>
          )}
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Mark all read
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {canSend && (
          <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 self-start">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Broadcast notification
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
              Deliver an immediate push and in-app alert to a role or regional hub.
            </p>
            <form onSubmit={handleBroadcast} className="space-y-3.5">
              <div>
                <label htmlFor="ntf-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Title
                </label>
                <input
                  id="ntf-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Saturday Robotics Showcase"
                  maxLength={120}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="ntf-body" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Message
                </label>
                <textarea
                  id="ntf-body"
                  required
                  rows={3}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Share schedule changes, deadlines, or reminders…"
                  maxLength={400}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ntf-role" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Audience
                  </label>
                  <select
                    id="ntf-role"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value as 'all' | RoleKey)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="all">All roles</option>
                    {Object.entries(ROLE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ntf-region" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Region
                  </label>
                  <select
                    id="ntf-region"
                    value={targetRegion}
                    onChange={(e) => setTargetRegion(e.target.value as RegionName)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="All Regions">All Regions</option>
                    {regionOptions.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="ntf-sev" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Priority
                </label>
                <select
                  id="ntf-sev"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as 'info' | 'success' | 'warning')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="info">Standard announcement</option>
                  <option value="success">Milestone / celebration</option>
                  <option value="warning">Action required / reminder</option>
                </select>
              </div>
              {sentNotice && (
                <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {sentNotice}
                </div>
              )}
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-sm font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                Send notification
              </button>
            </form>
          </section>
        )}

        <section className={`${canSend ? 'lg:col-span-7' : 'lg:col-span-12'} rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5`}>
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Inbox
            </h2>
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setFilterUnread(false)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  !filterUnread ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-500'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setFilterUnread(true)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  filterUnread ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-500'
                }`}
              >
                Unread
              </button>
            </div>
          </div>

          {scoped.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No notifications in this view.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {scoped.map((n) => {
                const isRead = n.readBy.includes(activeUser.id);
                return (
                  <div key={n.id} className="py-4 flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className={
                            n.severity === 'warning'
                              ? 'text-amber-600 dark:text-amber-400 font-semibold'
                              : n.severity === 'success'
                              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                              : 'text-[#3B5BDB] dark:text-[#6384FF] font-semibold'
                          }
                        >
                          {n.severity.charAt(0).toUpperCase() + n.severity.slice(1)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{n.targetRole === 'all' ? 'All roles' : ROLE_LABELS[n.targetRole]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{n.targetRegion}</span>
                      </div>
                      <h3 className={`mt-1 text-sm ${isRead ? 'font-medium text-slate-700 dark:text-slate-300' : 'font-bold text-slate-900 dark:text-slate-100'}`}>
                        {n.title}
                      </h3>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {n.body}
                      </p>
                      <div className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
                        {n.senderName} · {formatRelativeTime(n.createdAt)}
                      </div>
                    </div>
                    {!isRead && (
                      <button
                        type="button"
                        onClick={() => onMarkRead(n.id)}
                        className="text-xs font-semibold text-[#3B5BDB] dark:text-[#6384FF] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
