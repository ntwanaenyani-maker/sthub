import React, { useState } from 'react';
import { Download, Plus, Send, Check, X, Trophy, ShieldCheck, AlertTriangle, Clock, VolumeX } from 'lucide-react';
import type {
  AuditLogEntry,
  ChatFlagRecord,
  ChatModerationPolicy,
  CustomRoleDefinition,
  DirectMessage,
  GroupProject,
  InvoiceRecord,
  LiveClassSession,
  MeetingRecord,
  OnlineCourse,
  RegionName,
  RoleKey,
  UserRecord,
} from '../types/steamhub';
import { ROLE_LABELS, formatZar, isAdminRole, isLearnerLinkedToActor } from '../utils/rbac';
import {
  detectChatContactInfo,
  getAllowedChatPeers,
  isGroupAccessibleToChatUser,
} from '../utils/chatSecurity';
import { isWithinQuietHours } from '../utils/freeTierFeatures';
import { toCsvString } from '../utils/analytics';
import { downloadCsvFile, formatRelativeTime } from '../utils/storage';
import { COURSES, REGIONS } from '../data/seedData';
import { Avatar } from './Avatar';

/* ---------- GROUPS & COLLABORATION ---------- */
export const GroupsView: React.FC<{
  groups: GroupProject[];
  users: UserRecord[];
  activeUser: UserRecord;
  effectiveRole?: RoleKey;
  customRoles?: CustomRoleDefinition[];
  activeCustomRoleId?: string | null;
  scopedBranchId?: string;
  onSaveNotes: (groupId: string, notes: string) => void;
  onSendMessage: (groupId: string, text: string) => void;
}> = ({
  groups: rawGroups,
  users,
  activeUser,
  effectiveRole,
  customRoles,
  activeCustomRoleId = null,
  scopedBranchId = 'all',
  onSaveNotes,
  onSendMessage,
}) => {
  const actorRole = effectiveRole || activeUser.role;
  const branchGroups =
    scopedBranchId === 'all'
      ? rawGroups
      : rawGroups.filter((g) => (g.branchId || 'br-gn') === scopedBranchId);
  const groups = branchGroups.filter((g) =>
    isGroupAccessibleToChatUser(g, activeUser, actorRole, customRoles, activeCustomRoleId)
  );
  const [selectedId, setSelectedId] = useState(groups[0]?.id || '');
  const selected = groups.find((g) => g.id === selectedId) || groups[0];
  const [notesDraft, setNotesDraft] = useState(selected?.notes || '');
  const [chatText, setChatText] = useState('');
  const [groupChatError, setGroupChatError] = useState<string | null>(null);

  const handleSelect = (g: GroupProject) => {
    setSelectedId(g.id);
    setNotesDraft(g.notes);
    setGroupChatError(null);
  };

  if (!selected) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-10 text-center text-sm text-slate-500">
        No project groups are currently assigned to your linked learners.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Collaboration</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Projects and groups
        </h1>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-3">
          {groups.map((g) => {
            const active = g.id === selected.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => handleSelect(g)}
                className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#3B5BDB] dark:border-[#6384FF] bg-white dark:bg-[#131C31]'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{g.name}</div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {g.courseName} · {g.region}
                </div>
                <div className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  {g.memberIds.length} members · Facilitator: {g.teacherName}
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 space-y-5">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {selected.name} — Shared notes
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Members:{' '}
              {selected.memberIds
                .filter((id) =>
                  actorRole === 'teacher' ? isLearnerLinkedToActor('teacher', activeUser, id) : true
                )
                .map((id) => users.find((u) => u.id === id)?.displayName || 'Learner')
                .join(', ') || 'Linked cohort'}
            </p>
            <textarea
              aria-label="Shared project notes"
              rows={4}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              className="mt-3 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => onSaveNotes(selected.id, notesDraft)}
                className="px-4 py-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white text-xs font-semibold cursor-pointer"
              >
                Save notes
              </button>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Team discussion
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Allocated cohort only · Phone &amp; email sharing blocked
              </span>
            </div>
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {selected.messages.map((m) => (
                <div key={m.id} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{m.senderName}</span>
                    <span>{formatRelativeTime(m.sentAt)}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{m.text}</p>
                </div>
              ))}
            </div>
            {groupChatError && (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300 flex items-center gap-2"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{groupChatError}</span>
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cleaned = chatText.trim();
                if (!cleaned) return;
                const pii = detectChatContactInfo(cleaned);
                if (pii.blocked) {
                  setGroupChatError(pii.reasons[0]);
                  return;
                }
                setGroupChatError(null);
                onSendMessage(selected.id, cleaned);
                setChatText('');
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                value={chatText}
                onChange={(e) => {
                  setChatText(e.target.value);
                  if (groupChatError) setGroupChatError(null);
                }}
                placeholder={`Post as ${activeUser.displayName} (no phone numbers or emails)…`}
                aria-label="Send group message"
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                Send
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
};

/* ---------- MEETINGS ---------- */
export const MeetingsView: React.FC<{
  meetings: MeetingRecord[];
  users?: UserRecord[];
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  scopedBranchId?: string;
  onRequestMeeting: (payload: { learnerName: string; topic: string; preferredDate: string; region: Exclude<RegionName, 'All Regions'> }) => void;
  onRespondMeeting: (id: string, status: 'approved' | 'declined') => void;
}> = ({
  meetings: rawMeetings,
  users = [],
  activeUser,
  effectiveRole,
  scopedBranchId = 'all',
  onRequestMeeting,
  onRespondMeeting,
}) => {
  const linkedLearners = users.filter(
    (u) => u.role === 'learner' && isLearnerLinkedToActor(effectiveRole, activeUser, u.id)
  );
  const linkedLearnerNames = new Set(linkedLearners.map((u) => u.displayName));
  const branchMeetings =
    scopedBranchId === 'all'
      ? rawMeetings
      : rawMeetings.filter((m) => (m.branchId || 'br-gn') === scopedBranchId);
  const meetings =
    effectiveRole === 'teacher' || effectiveRole === 'parent'
      ? branchMeetings.filter(
          (m) => m.requesterId === activeUser.id || linkedLearnerNames.has(m.learnerName)
        )
      : branchMeetings;
  const useLinkedSelector = effectiveRole === 'teacher' || effectiveRole === 'parent';
  const [learnerName, setLearnerName] = useState(
    useLinkedSelector ? linkedLearners[0]?.displayName || '' : 'Ava Mokoena'
  );
  const [topic, setTopic] = useState('');
  const [date, setDate] = useState('2027-01-20');
  const canManage = isAdminRole(effectiveRole) || effectiveRole === 'teacher' || effectiveRole === 'regional_manager';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    if (useLinkedSelector && (!learnerName || !linkedLearnerNames.has(learnerName))) return;
    onRequestMeeting({
      learnerName: learnerName.trim() || activeUser.displayName,
      topic: topic.trim(),
      preferredDate: date,
      region: activeUser.region,
    });
    setTopic('');
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Scheduling</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Meetings
        </h1>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3.5 self-start"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Request a meeting</h2>
          <div>
            <label htmlFor="mtg-learner" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Learner
            </label>
            {useLinkedSelector ? (
              <select
                id="mtg-learner"
                required
                value={learnerName}
                onChange={(e) => setLearnerName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {linkedLearners.length === 0 ? (
                  <option value="">No linked learners assigned</option>
                ) : (
                  linkedLearners.map((l) => (
                    <option key={l.id} value={l.displayName}>
                      {l.displayName} ({l.region})
                    </option>
                  ))
                )}
              </select>
            ) : (
              <input
                id="mtg-learner"
                required
                value={learnerName}
                onChange={(e) => setLearnerName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            )}
          </div>
          <div>
            <label htmlFor="mtg-topic" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Topic
            </label>
            <input
              id="mtg-topic"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Term 1 progress check-in"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="mtg-date" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Preferred date
            </label>
            <input
              id="mtg-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={useLinkedSelector && linkedLearners.length === 0}
            className="w-full rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white py-2 text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            Submit request
          </button>
        </form>

        <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
            Scheduled and pending requests
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {meetings.map((m) => (
              <div key={m.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{m.topic}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {m.requesterName} · Learner: {m.learnerName} · {m.region} · {m.preferredDate}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      m.status === 'approved'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : m.status === 'declined'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {m.status.charAt(0).toUpperCase() + m.status.slice(1)}
                  </span>
                  {canManage && m.status === 'requested' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onRespondMeeting(m.id, 'approved')}
                        aria-label={`Approve meeting ${m.topic}`}
                        className="p-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondMeeting(m.id, 'declined')}
                        aria-label={`Decline meeting ${m.topic}`}
                        className="p-1.5 rounded-lg border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

/* ---------- DIRECT MESSAGES ---------- */
export const MessagesView: React.FC<{
  messages: DirectMessage[];
  users: UserRecord[];
  groups?: GroupProject[];
  onlineCourses?: OnlineCourse[];
  liveClasses?: LiveClassSession[];
  customRoles?: CustomRoleDefinition[];
  activeCustomRoleId?: string | null;
  activeUser: UserRecord;
  effectiveRole?: RoleKey;
  chatFlags?: ChatFlagRecord[];
  moderationPolicy?: ChatModerationPolicy;
  onFlagPiiAttempt?: (recipientId: string, recipientName: string, reasons: string[], snippet: string) => void;
  onUpdateFlagStatus?: (flagId: string, status: ChatFlagRecord['status']) => void;
  onUpdateModerationPolicy?: (policy: ChatModerationPolicy) => void;
  onSendMessage: (recipientId: string, subject: string, body: string) => void;
}> = ({
  messages,
  users,
  groups = [],
  onlineCourses = [],
  liveClasses = [],
  customRoles = [],
  activeCustomRoleId = null,
  activeUser,
  effectiveRole,
  chatFlags = [],
  moderationPolicy,
  onFlagPiiAttempt,
  onUpdateFlagStatus,
  onUpdateModerationPolicy,
  onSendMessage,
}) => {
  const actorRole = effectiveRole || activeUser.role;
  const canModerate = isAdminRole(actorRole);
  const policy: ChatModerationPolicy = moderationPolicy || {
    quietHoursEnabled: false,
    quietStart: '20:00',
    quietEnd: '06:00',
    quietRoles: ['learner', 'teacher'],
    mutedUserIds: [],
  };

  const now = new Date();
  const nowHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const isMuted = !canModerate && policy.mutedUserIds.includes(activeUser.id);
  const inQuietWindow =
    !canModerate &&
    policy.quietHoursEnabled &&
    policy.quietRoles.includes(actorRole) &&
    isWithinQuietHours(nowHHMM, policy.quietStart, policy.quietEnd);

  const peers = getAllowedChatPeers({
    actorUser: activeUser,
    actorRole,
    users,
    groups,
    onlineCourses,
    liveClasses,
    customRoles,
    activeCustomRoleId,
  });
  const allowedPeerIds = new Set([activeUser.id, ...peers.map((p) => p.id)]);
  const visibleMessages = canModerate
    ? messages
    : messages.filter(
        (m) =>
          (m.senderId === activeUser.id || m.recipientId === activeUser.id) &&
          allowedPeerIds.has(m.senderId) &&
          allowedPeerIds.has(m.recipientId)
      );
  const [recipientId, setRecipientId] = useState(peers[0]?.id || '');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [muteUserId, setMuteUserId] = useState('');

  const effectiveRecipientId =
    recipientId && allowedPeerIds.has(recipientId) ? recipientId : peers[0]?.id || '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isMuted) {
      setChatError('Your account is currently muted by an administrator for safeguarding review.');
      return;
    }
    if (inQuietWindow) {
      setChatError(`Quiet hours are active (${policy.quietStart}–${policy.quietEnd}). Messaging resumes outside quiet hours.`);
      return;
    }
    if (!effectiveRecipientId || !allowedPeerIds.has(effectiveRecipientId) || !subject.trim() || !body.trim()) {
      setChatError('Select an allocated recipient and enter a subject and message.');
      return;
    }
    const pii = detectChatContactInfo(`${subject}\n${body}`);
    if (pii.blocked) {
      setChatError(pii.reasons[0]);
      const recipient = peers.find((p) => p.id === effectiveRecipientId);
      onFlagPiiAttempt?.(
        effectiveRecipientId,
        recipient?.displayName || 'Unknown User',
        pii.reasons,
        `${subject.trim()}: ${body.trim()}`.slice(0, 140)
      );
      return;
    }
    setChatError(null);
    onSendMessage(effectiveRecipientId, subject.trim(), body.trim());
    setSubject('');
    setBody('');
  };

  const handleExportFlagsCsv = () => {
    const rows: (string | number)[][] = chatFlags.map((f) => [
      f.createdAt,
      f.senderName,
      f.senderRole,
      f.recipientName,
      f.reasons.join(' | '),
      f.snippet,
      f.status,
    ]);
    const csv = toCsvString(
      ['Date', 'Sender', 'Role', 'Recipient', 'Reasons', 'Snippet', 'Status'],
      rows
    );
    downloadCsvFile(`steamhub-chat-moderation-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  const openFlagsCount = chatFlags.filter((f) => f.status === 'open').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Communication &amp; Safeguarding</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Messages
          </h1>
        </div>
        {canModerate && (
          <button
            type="button"
            disabled={chatFlags.length === 0}
            onClick={handleExportFlagsCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Moderation Audit CSV
          </button>
        )}
      </div>

      <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          <strong>Safeguarded in-app messaging:</strong> Students, teachers, and tutors can only message people allocated to their classes or profile. Exchanging phone numbers, WhatsApp links, or email addresses is strictly blocked and logged for safeguarding review.
          {policy.quietHoursEnabled && (
            <span className="ml-1 font-semibold">
              Quiet hours: {policy.quietStart}–{policy.quietEnd}.
            </span>
          )}
        </span>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3.5 self-start"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Compose message</h2>
          {(chatError || isMuted || inQuietWindow) && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300 flex items-center gap-2"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {chatError ||
                  (isMuted
                    ? 'Your messaging access is paused by an administrator.'
                    : `Quiet hours active (${policy.quietStart}–${policy.quietEnd}). Sending disabled until outside window.`)}
              </span>
            </div>
          )}
          <div>
            <label htmlFor="msg-to" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Recipient (Allocated Contacts)
            </label>
            <select
              id="msg-to"
              value={effectiveRecipientId}
              onChange={(e) => {
                setRecipientId(e.target.value);
                if (chatError) setChatError(null);
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {peers.length === 0 ? (
                <option value="">No allocated contacts available</option>
              ) : (
                peers.map((p) => {
                  const crName = p.customRoleId
                    ? customRoles.find((cr) => cr.id === p.customRoleId)?.name
                    : undefined;
                  return (
                    <option key={p.id} value={p.id}>
                      {p.displayName} ({crName || ROLE_LABELS[p.role]})
                    </option>
                  );
                })
              )}
            </select>
          </div>
          <div>
            <label htmlFor="msg-subj" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Subject
            </label>
            <input
              id="msg-subj"
              required
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                if (chatError) setChatError(null);
              }}
              placeholder="Progress update"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="msg-body" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Message
            </label>
            <textarea
              id="msg-body"
              required
              rows={4}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                if (chatError) setChatError(null);
              }}
              placeholder="Write your note (phone numbers and email addresses are blocked)…"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={peers.length === 0 || isMuted || inQuietWindow}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white py-2 text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            Send message
          </button>
        </form>

        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
            Inbox &amp; sent thread
          </h2>
          {visibleMessages.length === 0 ? (
            <p className="py-6 text-sm text-slate-500 dark:text-slate-400">
              No messages exchanged with your allocated contacts yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleMessages.map((m) => (
                <div key={m.id} className="py-3.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      <strong className="text-slate-800 dark:text-slate-200">{m.senderName}</strong> → {m.recipientName}
                    </span>
                    <span>{formatRelativeTime(m.createdAt)}</span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{m.subject}</div>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{m.body}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Super Admin Moderation & Safeguarding Panel */}
      {canModerate && (
        <div className="grid lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" aria-hidden="true" />
                Flagged PII Review Queue ({openFlagsCount} open)
              </h2>
              <span className="text-xs font-mono text-slate-500">{chatFlags.length} total</span>
            </div>
            {chatFlags.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No blocked contact-sharing attempts logged yet. Any phone number, WhatsApp link, or email attempt will appear here automatically.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                {chatFlags.map((f) => (
                  <div key={f.id} className="py-3 space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {f.senderName} <span className="font-normal text-slate-500">({ROLE_LABELS[f.senderRole]}) → {f.recipientName}</span>
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">{formatRelativeTime(f.createdAt)}</span>
                    </div>
                    <p className="text-amber-700 dark:text-amber-300 font-medium">{f.reasons.join(' ')}</p>
                    <p className="font-mono text-[11px] bg-slate-50 dark:bg-slate-900 rounded px-2.5 py-1.5 text-slate-600 dark:text-slate-300 break-words">
                      “{f.snippet}”
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded ${
                        f.status === 'open'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      }`}>
                        {f.status}
                      </span>
                      {onUpdateFlagStatus && f.status === 'open' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onUpdateFlagStatus(f.id, 'reviewed')}
                            className="inline-flex items-center gap-1 rounded bg-[#3B5BDB] text-white px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
                          >
                            <Check className="w-3 h-3" aria-hidden="true" />
                            Mark Reviewed
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateFlagStatus(f.id, 'dismissed')}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            <X className="w-3 h-3" aria-hidden="true" />
                            Dismiss
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              Quiet Hours &amp; User Mute Controls
            </h2>

            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between gap-2 font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <span>Enable messaging quiet hours</span>
                <input
                  type="checkbox"
                  checked={policy.quietHoursEnabled}
                  onChange={(e) =>
                    onUpdateModerationPolicy?.({ ...policy, quietHoursEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#3B5BDB]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qh-start" className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">Start (HH:MM)</label>
                  <input
                    id="qh-start"
                    type="time"
                    value={policy.quietStart}
                    onChange={(e) =>
                      onUpdateModerationPolicy?.({ ...policy, quietStart: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="qh-end" className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">End (HH:MM)</label>
                  <input
                    id="qh-end"
                    type="time"
                    value={policy.quietEnd}
                    onChange={(e) =>
                      onUpdateModerationPolicy?.({ ...policy, quietEnd: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <VolumeX className="w-3.5 h-3.5 text-rose-500" aria-hidden="true" />
                  Muted Users ({policy.mutedUserIds.length})
                </div>
                <div className="flex gap-2">
                  <select
                    aria-label="Select user to mute"
                    value={muteUserId}
                    onChange={(e) => setMuteUserId(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Choose user to mute…</option>
                    {users
                      .filter((u) => !isAdminRole(u.role) && !policy.mutedUserIds.includes(u.id))
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.displayName} ({ROLE_LABELS[u.role]})
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!muteUserId}
                    onClick={() => {
                      if (!muteUserId) return;
                      onUpdateModerationPolicy?.({
                        ...policy,
                        mutedUserIds: [...policy.mutedUserIds, muteUserId],
                      });
                      setMuteUserId('');
                    }}
                    className="rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white px-3 py-1.5 font-semibold cursor-pointer"
                  >
                    Mute
                  </button>
                </div>
                {policy.mutedUserIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {policy.mutedUserIds.map((uid) => {
                      const u = users.find((x) => x.id === uid);
                      return (
                        <button
                          key={uid}
                          type="button"
                          onClick={() =>
                            onUpdateModerationPolicy?.({
                              ...policy,
                              mutedUserIds: policy.mutedUserIds.filter((id) => id !== uid),
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                        >
                          {u?.displayName || uid}
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

/* ---------- BILLING & INVOICES ---------- */
export const BillingView: React.FC<{
  invoices: InvoiceRecord[];
  effectiveRole: RoleKey;
  scopedBranchId?: string;
  availableCourses?: string[];
  onCreateInvoice: (payload: { learnerName: string; courseName: string; amountZar: number; dueDate: string }) => void;
  onMarkPaid: (invoiceId: string) => void;
}> = ({ invoices: rawInvoices, effectiveRole, scopedBranchId = 'all', availableCourses, onCreateInvoice, onMarkPaid }) => {
  const courseOptions = availableCourses && availableCourses.length > 0 ? availableCourses : [...COURSES];
  const roleFilteredInvoices =
    effectiveRole === 'driver'
      ? rawInvoices.filter((i) => i.category === 'transport' || i.courseName.toLowerCase().includes('transport'))
      : rawInvoices;
  const invoices = scopedBranchId === 'all' ? roleFilteredInvoices : roleFilteredInvoices.filter((i) => (i.branchId || 'br-gn') === scopedBranchId);
  const canWrite = isAdminRole(effectiveRole) || effectiveRole === 'billing_officer' || effectiveRole === 'driver';
  const [showCreate, setShowCreate] = useState(false);
  const [learnerName, setLearnerName] = useState('');
  const [courseName, setCourseName] = useState<string>(courseOptions[0]);
  const [amount, setAmount] = useState('450');
  const [dueDate, setDueDate] = useState('2027-01-31');

  const paidSum = invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + i.amountZar, 0);
  const pendingSum = invoices.filter((i) => i.status === 'pending').reduce((s, i) => s + i.amountZar, 0);
  const overdueSum = invoices.filter((i) => i.status === 'overdue').reduce((s, i) => s + i.amountZar, 0);

  const handleExport = () => {
    const csv = toCsvString(
      ['Invoice', 'Account', 'Learner', 'Course', 'Amount (ZAR)', 'Status', 'Due Date'],
      invoices.map((i) => [i.id.toUpperCase(), i.accountCode, i.learnerName, i.courseName, i.amountZar, i.status, i.dueDate])
    );
    downloadCsvFile('steamhub-invoices.csv', csv);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Finance & tuition</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Billing and invoices
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={() => setShowCreate((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New invoice
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Collected</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatZar(paidSum)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Pending</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">{formatZar(pendingSum)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Overdue</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-red-600 dark:text-red-400">{formatZar(overdueSum)}</div>
        </div>
      </div>

      {canWrite && showCreate && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!learnerName.trim()) return;
            onCreateInvoice({
              learnerName: learnerName.trim(),
              courseName,
              amountZar: Math.max(0, Number(amount) || 0),
              dueDate,
            });
            setLearnerName('');
            setShowCreate(false);
          }}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 grid sm:grid-cols-4 gap-4"
        >
          <input required value={learnerName} onChange={(e) => setLearnerName(e.target.value)} placeholder="Learner name" aria-label="Learner name" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100" />
          <select value={courseName} onChange={(e) => setCourseName(e.target.value)} aria-label="Course name" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100">
            {courseOptions.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input type="number" min="0" required value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Amount in Rand" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100" />
          <button type="submit" className="rounded-lg bg-[#3B5BDB] text-white text-xs font-semibold px-4 py-2 cursor-pointer">
            Create invoice
          </button>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">Invoice</th>
              <th className="py-3 px-4">Learner</th>
              <th className="py-3 px-4">Course</th>
              <th className="py-3 px-4">Due</th>
              <th className="py-3 px-4 text-right">Amount</th>
              <th className="py-3 px-4">Status</th>
              {canWrite && <th className="py-3 px-4 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400">{inv.id.toUpperCase()} · {inv.accountCode}</td>
                <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{inv.learnerName}</td>
                <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">{inv.courseName}</td>
                <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400">{inv.dueDate}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">{formatZar(inv.amountZar)}</td>
                <td className="py-3 px-4 text-xs font-semibold">
                  <span className={inv.status === 'paid' ? 'text-emerald-600 dark:text-emerald-400' : inv.status === 'overdue' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}>
                    {inv.status.charAt(0).toUpperCase() + inv.status.slice(1)}
                  </span>
                </td>
                {canWrite && (
                  <td className="py-3 px-4 text-right">
                    {inv.status !== 'paid' && (
                      <button
                        type="button"
                        onClick={() => onMarkPaid(inv.id)}
                        className="text-xs font-semibold text-[#3B5BDB] dark:text-[#6384FF] hover:underline cursor-pointer"
                      >
                        Mark paid
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ---------- LEADERBOARD ---------- */
export const LeaderboardView: React.FC<{
  users: UserRecord[];
  activeUser?: UserRecord;
  effectiveRole?: RoleKey;
}> = ({ users, activeUser, effectiveRole }) => {
  const actorRole = effectiveRole || activeUser?.role || 'admin';
  const ranked = [...users]
    .filter(
      (u) =>
        u.role === 'learner' &&
        (actorRole === 'teacher' ? isLearnerLinkedToActor('teacher', activeUser, u.id) : true)
    )
    .sort((a, b) => b.points - a.points);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Innovation standings</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Leaderboard
        </h1>
      </div>

      {ranked.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No linked learners are currently assigned to your profile.
        </div>
      ) : (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] divide-y divide-slate-100 dark:divide-slate-800">
          {ranked.map((u, idx) => (
            <div key={u.id} className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <span className="font-mono text-sm font-semibold tabular-nums w-6 text-slate-500 dark:text-slate-400">
                  #{idx + 1}
                </span>
                <Avatar name={u.displayName} emoji={u.avatarEmoji} src={u.avatarUrl} size="md" />
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    {u.displayName}
                    {idx === 0 && <Trophy className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {u.region} · {u.streakDays} day streak
                  </div>
                </div>
              </div>
              <div className="font-mono text-base font-semibold tabular-nums text-[#3B5BDB] dark:text-[#6384FF]">
                {u.points.toLocaleString()} pts
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
};

/* ---------- AUDIT LOG ---------- */
export const AuditLogView: React.FC<{ logs: AuditLogEntry[]; regionCount?: number }> = ({ logs, regionCount }) => {
  const regionNote = regionCount ?? REGIONS.length;
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Security & governance · {regionNote} hubs monitored
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Audit log
          </h1>
        </div>
        <button
          type="button"
          onClick={() =>
            downloadCsvFile(
              'steamhub-audit-log.csv',
              toCsvString(
                ['Actor', 'Action', 'Target', 'Detail', 'Time'],
                logs.map((l) => [l.actorName, l.action, l.target, l.detail, l.createdAt])
              )
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export CSV
        </button>
      </div>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">Actor</th>
              <th className="py-3 px-4">Action</th>
              <th className="py-3 px-4">Target</th>
              <th className="py-3 px-4">Detail</th>
              <th className="py-3 px-4 text-right">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">{l.actorName}</td>
                <td className="py-3 px-4 text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">{l.action}</td>
                <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">{l.target}</td>
                <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">{l.detail}</td>
                <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {formatRelativeTime(l.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
};
